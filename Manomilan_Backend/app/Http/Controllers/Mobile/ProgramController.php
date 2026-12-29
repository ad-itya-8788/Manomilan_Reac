<?php

namespace App\Http\Controllers\Mobile;

use App\Services\UploadStorage;

use App\Support\AuditLogger;
use App\Support\MobileCheckout;
use App\Support\MobilePolicy as Policy;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProgramController
{
    public static function wake(): void
    {
        DB::afterCommit(fn () => Cache::forever('mobile.changed', (string) str()->uuid()));
    }

    public function forms(Request $r)
    {
        $entries = collect($this->available($r))->filter(fn ($entry) => $entry['kind'] === 'Forms' || !empty($entry['submittedForm']))->values();
        return response()->json(['data' => $entries])->header('Cache-Control', 'private, no-store');
    }

    private function available(Request $r): array
    {
        if ($key = $r->attributes->get('guestKey')) {
            $settings = Policy::current()['settings'];
            if (!empty($settings['theme']['maintenance'])) {
                return [];
            }
            return \App\Support\MobilePrograms::resolve(null, $settings['entries'] ?? [], [], [], $key)[0];
        }
        abort_unless($r->user(), 401);
        $cfg = Policy::effective($r->user());
        abort_if($cfg['ackRequired'] && ! $r->is('*/read'), 403, 'Acknowledge your notice first.');
        abort_if($cfg['blocked'] || $cfg['restriction'] || $cfg['theme']['maintenance'], 403);
        return $cfg['entries'];
    }

    private function entry(Request $r, string $id): array
    {
        $e = collect($this->available($r))->firstWhere('id', $id);
        abort_unless($e, 403, 'This item is not available.');
        abort_unless($r->input('fingerprint') === $e['fingerprint'], 409, 'Content changed. Reopen the item.');

        return $e;
    }

    public function receipt(Request $r, string $id)
    {
        $e = $this->entry($r, $id);
        $key = ['user_id' => $r->user()->id, 'fingerprint' => $e['fingerprint']];
        $values = ['read_at' => now()];
        if ($r->boolean('ack')) {
            $values['ack_at'] = now();
        }
        DB::table('mobile_receipts')->upsert([$key + $values], array_keys($key), array_keys($values));
        self::wake();

        return ['success' => true];
    }

    public function device(Request $r)
    {
        if (! $r->isMethod('delete')) {
            abort_unless(isset(Policy::effective($r->user())['items']['notifications.push']), 403);
        }
        $r->validate(['token' => ['required', 'regex:/^(Expo|Exponent)PushToken\[[a-zA-Z0-9_-]{8,150}\]$/']]);
        $q = DB::table('mobile_devices');
        if ($r->isMethod('delete')) {
            $q->where('user_id', $r->user()->id)->where('token', $r->token)->delete();
        } else {
            $q->updateOrInsert(['token' => $r->token], ['user_id' => $r->user()->id, 'updated_at' => now()]);
        }

        return ['success' => true];
    }

    public function submit(Request $r, string $id)
    {
        $files = [];
        try {
            return DB::transaction(function () use ($r, $id, &$files) {
                DB::table('mobile_revisions')->where('id', 1)->lockForUpdate()->first();
                $e = $this->entry($r, $id);
                abort_unless(in_array($e['kind'], ['Forms', 'Events']) && $e['open'], 403, 'Registration closed.');
                $q = DB::table('mobile_responses')->where('entry', $id);
                $guest = $r->attributes->get('guestKey');
                $user = $guest ? null : $r->user();
                $old = (clone $q)->where($guest ? 'guest_key' : 'user_id', $guest ?? $user->id)->orderByDesc('attempt')->lockForUpdate()->first();
                $attempt = 1;
                if (!empty($e['multiple']) && $old) {
                    $attempt = $old->attempt + 1;
                    $old = null;
                }
                abort_if($old && (! ($e['editable'] ?? false) || $old->verified_at || $old->status === 'approved'), 409, 'Already submitted.');
                abort_if((! $old || $old->status === 'rejected') && ! empty($e['limit']) && $q->where('status', '!=', 'rejected')->count() >= $e['limit'], 409, 'Registration is full.');
                $input = $r->input('answers', []);
                if (is_string($input)) {
                    $input = json_decode($input, true);
                }
                abort_unless(is_array($input), 422);
                $answers = [];
                $rules = [];
                $values = [];
                $labels = [];
                $uploads = [];
                foreach ($e['fields'] ?? [] as $field) {
                    $k = $field['id'];
                    $type = $field['type'];
                    if (! ($field['visible'] ?? true) || in_array($type, ['heading', 'information', 'payment'])) {
                        continue;
                    }
                    if (! empty($field['when']) && ! in_array($field['equals'], array_map('strval', (array) ($answers[$field['when']] ?? [])), true)) {
                        continue;
                    }
                    $upload = in_array($type, ['photo', 'document']);
                    $v = $upload ? $r->file($k) : ($input[$k] ?? null);
                    $required = $field['required'] ?? false;
                    $opts = array_map('trim', explode(',', $field['options'] ?? ''));
                    $rule = [$required ? 'required' : 'nullable'];
                    $rule = array_merge($rule, match ($type) {
                        'email' => ['string', 'email', 'max:254'],'mobile' => ['string', 'regex:/^\+?[0-9]{8,15}$/'],
                        'rating' => ['integer', 'between:1,5'],
                        'date' => array_filter(['date_format:Y-m-d', !empty($field['minDate']) ? 'after_or_equal:'.$field['minDate'] : null, !empty($field['maxDate']) ? 'before_or_equal:'.$field['maxDate'] : null]),'time' => ['date_format:H:i'],'number' => ['numeric'],
                        'multi' => ['array', 'list', 'max:100'],'radio','dropdown' => ['string', Rule::in($opts)],
                        'checkbox','consent' => [$required ? 'accepted' : 'boolean'],
                        'document' => ['file', 'mimes:pdf', 'extensions:pdf', 'max:'.(1024 * ($field['maxMB'] ?? 5))],
                        'photo' => ['image', 'mimes:jpeg,png,webp', 'extensions:jpg,jpeg,png,webp', 'max:'.(1024 * ($field['maxMB'] ?? 5)), 'dimensions:max_width=6000,max_height=6000'],
                        default => ['string', 'max:5000']
                    });
                    foreach (['min', 'max'] as $bound) {
                        if (isset($field[$bound]) && in_array($type, ['text', 'number', 'textarea', 'address', 'multi'])) {
                            $rule[] = $bound.':'.$field[$bound];
                        }
                    }
                    if ($type === 'multi') {
                        $rules[$k.'.*'] = ['string', 'distinct', Rule::in($opts)];
                    }
                    $values[$k] = $v;
                    $rules[$k] = $rule;
                    $labels[$k] = $field['label'];
                    if ($upload) {
                        if ($v) {
                            $uploads[$k] = $v;
                        }
                    } elseif (is_scalar($v) || ($type === 'multi' && is_array($v) && ! array_filter($v, fn ($a) => ! is_string($a)))) {
                        $answers[$k] = $v;
                    }
                }
                validator($values, $rules, [], $labels)->validate();
                abort_if(array_diff_key($input, $labels) || array_diff_key($r->allFiles(), $labels), 422, 'Unknown field.');
                if (! empty($e['terms'])) {
                    $r->validate(['terms' => 'accepted']);
                }
                $paid = ! empty($e['amount']);
                $gateway = ($e['gateway'] ?? 'bank') === 'razorpay';
                if ($old && $old->payment_ref && str_starts_with($old->payment_ref, 'plink_')) {
                    abort(409, 'Checkout already started.');
                }
                if ($paid && ! $gateway) {
                    $r->merge(['reference' => strtoupper((string) $r->reference)]);
                }
                if ($paid && ! $gateway) {
                    $r->validate(['reference' => ['required', 'regex:/^[A-Za-z0-9-]{6,64}$/', Rule::unique('mobile_responses', 'payment_ref')->ignore($old?->id)]]);
                }
                foreach ($uploads as $key => $file) {
                    $path = UploadStorage::store($file, 'mobile-private');
                    abort_unless($path, 503);
                    $files[] = $path;
                    $answers[$key] = ['file' => $path];
                }
                unset($e['response']);
                $e['source'] = $guest || $r->header('X-Form-Client') === 'website' ? 'Public Website' : 'Mobile App';
                $row = ['attempt' => $attempt, 'entry' => $id, 'guest_key' => $guest, 'user_id' => $user?->id, 'status' => $paid ? 'payment pending' : (($e['approval'] ?? false) ? 'pending' : 'approved'), 'remarks' => null, 'payment_ref' => $paid && ! $gateway ? strtoupper($r->reference) : null, 'version' => Policy::current()['version'], 'schema' => json_encode($e, JSON_THROW_ON_ERROR), 'answers' => json_encode($answers, JSON_THROW_ON_ERROR), 'updated_at' => now()];
                if (! empty($e['campaign'])) {
                    $campaign = DB::table('melava_campaigns')->find($e['campaign']);
                    abort_unless($campaign && $campaign->status === 'active' && $campaign->currency === 'INR' && (float) $campaign->registration_fee === (float) ($e['amount'] ?? 0), 409, 'Campaign unavailable.');
                    abort_if(DB::table('profile_melava_registrations')->where(['profile_id' => $user->profile_id, 'melava_campaign_id' => $campaign->id])->exists(), 409, 'Already registered.');
                }
                if ($user && $row['status'] === 'approved') {
                    MobileCheckout::register($e, $user->id);
                }
                if ($old) {
                    DB::table('mobile_responses')->where('id', $old->id)->update($row);
                    $number = $old->id;
                } else {
                    $number = DB::table('mobile_responses')->insertGetId($row + ['created_at' => now()]);
                }
                self::wake();

                return ['data' => ['id' => $number, 'status' => $row['status'], 'message' => $e['success'] ?? 'Submitted']];
            });
        } catch (\Throwable $error) {
            foreach ($files as $path) {
                Storage::disk('local')->delete($path);
            }throw $error;
        }
    }

    public function checkout(Request $r, string $id)
    {
        $e = $this->entry($r, $id);
        abort_unless(! empty($e['response']), 403);

        return ['data' => MobileCheckout::check($e['response']->id, true)];
    }

    public function results(string $id)
    {
        $entry = collect(Policy::current()['settings']['entries'])->firstWhere('id', $id);
        abort_unless(! empty($entry['poll']), 404);
        $question = $entry['fields'][0];
        $counts = array_fill_keys(array_map('trim', explode(',', $question['options'])), 0);
        foreach (DB::table('mobile_responses')->where('entry', $id)->select('answers')->cursor() as $row) {
            $answer = json_decode($row->answers, true)[$question['id']] ?? null;
            if (is_string($answer)) {
                $counts[$answer] = ($counts[$answer] ?? 0) + 1;
            }
        }

        return ['total' => array_sum($counts), 'choices' => collect($counts)->map(fn ($votes, $name) => ['label' => (string) $name, 'votes' => $votes])->values()];
    }

    private function removable(object $row, array $schema): bool
    {
        return ($schema['kind'] ?? null) === 'Forms' && empty($schema['poll']) && empty($schema['amount']) && ! $row->payment_ref && ! $row->verified_at;
    }

    public function deleteResponses(Request $r, string $id, AuditLogger $audit)
    {
        $ids = $r->validate(['ids' => 'required|array|list|min:1|max:50', 'ids.*' => 'required|integer|min:1|distinct'])['ids'];

        return DB::transaction(function () use ($ids, $id, $r, $audit) {
            $query = DB::table('mobile_responses')->where('entry', $id)->whereIn('id', $ids);
            $rows = (clone $query)->orderBy('id')->lockForUpdate()->get();
            abort_unless($rows->count() === count($ids), 409, 'Responses changed. Reload this report and select again.');
            $deleted = $this->removeRows($query, $rows, $r, $audit, $id);
            self::wake();

            return ['deleted' => $deleted];
        });
    }

    private function removeRows($query, $rows, Request $r, AuditLogger $audit, string $id, bool $whole = false): int
    {
        $files = [];
        foreach ($rows as $row) {
            $schema = json_decode($row->schema, true, 512, JSON_THROW_ON_ERROR);
            if ($whole) {
                unset($schema['poll']);
            }
            abort_unless($this->removable($row, $schema), 403, 'Only unpaid custom form responses can be removed.');
            foreach (json_decode($row->answers, true, 512, JSON_THROW_ON_ERROR) as $answer) {
                if (isset($answer['file']) && is_string($answer['file']) && preg_match('~^mobile-private/[a-zA-Z0-9]+\.[a-zA-Z0-9]+$~D', $answer['file'])) {
                    $files[] = $answer['file'];
                }
            }
            $audit->log($r->user(), 'mobile.response_deleted', 'system_configuration', 'MobileResponse', $row->id, null, ['entry' => $id, 'user' => $row->user_id, 'version' => $row->version, 'status' => $row->status]);
        }
        $deleted = $query->delete();
        DB::afterCommit(function () use ($files) {
            if ($files && ! Storage::disk('local')->delete($files)) {
                report(new \RuntimeException('Could not remove all form attachments.'));
            }
        });
        return $deleted;
    }

    public function formDeletion(Request $r, string $id, AuditLogger $audit, ConfigurationController $config)
    {
        return DB::transaction(function () use ($r, $id, $audit, $config) {
            $delete = $r->isMethod('delete');
            if ($delete) {
                DB::table('mobile_revisions')->where('id', 1)->lockForUpdate()->first();
            }
            $current = Policy::current();
            $settings = $current['settings'];
            $entry = collect($settings['entries'])->firstWhere('id', $id);
            abort_unless(($entry['kind'] ?? null) === 'Forms' && empty($entry['registration']), 404);
            $query = DB::table('mobile_responses')->where('entry', $id);
            $rows = (clone $query)->orderBy('id')->when($delete, fn ($q) => $q->lockForUpdate())->get();
            $files = 0;
            foreach ($rows as $row) {
                $schema = json_decode($row->schema, true, 512, JSON_THROW_ON_ERROR);
                unset($schema['poll']);
                abort_unless($this->removable($row, $schema), 403, 'Protected payment or registration records prevent deletion.');
                foreach (json_decode($row->answers, true, 512, JSON_THROW_ON_ERROR) as $answer) {
                    if (isset($answer['file'])) {
                        $files++;
                    }
                }
            }
            $snapshot = hash_hmac('sha256', json_encode([$r->user()->id, $id, $current['version'], $rows], JSON_THROW_ON_ERROR), config('app.key'));
            if (! $delete) {
                return response()->json(['title' => $entry['title'], 'count' => $rows->count(), 'files' => $files, 'snapshot' => $snapshot, 'version' => $current['version']], 200, ['Cache-Control' => 'no-store']);
            }
            abort_unless($r->boolean('confirm') && hash_equals($snapshot, $r->string('snapshot')->toString()), 409, 'Records changed or confirmation missing. Review the deletion again.');
            $settings['entries'] = array_values(array_filter($settings['entries'], fn ($item) => $item['id'] !== $id));
            $this->removeRows($query, $rows, $r, $audit, $id, true);
            $audit->log($r->user(), 'mobile.form_deleted', 'system_configuration', 'MobileRevision', $current['version'], null, ['entry' => $id, 'responses' => $rows->count()]);
            $r->replace(['version' => $current['version'], 'settings' => $settings]);
            return $config->publish($r);
        });
    }

    public function responses(Request $r, string $id)
    {
        $q = DB::table('mobile_responses as r')->leftJoin('users as u', 'u.id', '=', 'r.user_id')->where('r.entry', $id)->select('u.name', 'r.*')->orderByDesc('r.id');
        if ($r->filled('status')) {
            $q->where('r.status', $r->input('status'));
        }
        if ($r->filled('q')) {
            $q->where(fn ($b) => $b->where('u.name', 'like', '%'.$r->input('q').'%')->orWhere('r.id', $r->integer('q')));
        }
        $rows = $q->paginate(50);
        $rows->through(function ($row) {
            $schema = json_decode($row->schema, true);
            $row->source = $schema['source'] ?? 'Mobile App';
            $row->name ??= $row->guest_key ? 'Guest' : 'Former member';
            unset($row->guest_key);
            $row->removable = $this->removable($row, $schema);
            $row->submitted_at = Carbon::parse($row->created_at)->timezone('Asia/Kolkata')->format('d M Y, h:i A').' IST';
            $row->title = $schema['title'];
            $row->amount = $schema['amount'] ?? 0;
            $row->labels = collect($schema['fields'] ?? [])->pluck('label', 'id');
            $row->answers = collect(json_decode($row->answers, true))->map(fn ($v) => isset($v['file']) ? ['upload' => true] : $v);
            unset($row->schema);

            return $row;
        });

        return $rows;
    }

    public function download(int $id, string $field)
    {
        $row = DB::table('mobile_responses')->find($id);
        abort_unless($row, 404);
        $file = json_decode($row->answers, true)[$field]['file'] ?? null;
        abort_unless(is_string($file) && str_starts_with($file, 'mobile-private/'), 404);

        return Storage::disk('local')->download($file, null, ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    public function review(Request $r, int $id, AuditLogger $audit)
    {
        $row = DB::table('mobile_responses')->lockForUpdate()->find($id);
        abort_unless($row, 404);
        $data = $r->validate(['status' => 'required|in:approved,rejected,pending', 'remarks' => 'nullable|string|max:500']);
        $schema = json_decode($row->schema, true);
        abort_if($row->status === 'approved' && $data['status'] !== 'approved', 409, 'Approved registration is locked.');
        if (($schema['gateway'] ?? null) === 'razorpay' && ! empty($schema['amount']) && ! $row->verified_at) {
            abort(409, 'Awaiting provider confirmation.');
        }
        if ($row->user_id && $row->status !== 'approved' && $data['status'] === 'approved') {
            MobileCheckout::register($schema, $row->user_id);
        }
        if ($row->payment_ref && ! $row->verified_at && $data['status'] !== 'rejected') {
            abort_unless($r->input('verifiedReference') === $row->payment_ref, 422, 'Confirm the matching bank reference first.');
            $data['verified_at'] = now();
        }
        abort_if($row->status === 'rejected' && $data['status'] !== 'rejected', 409, 'Rejected entries must be resubmitted.');
        DB::table('mobile_responses')->where('id', $id)->update($data + ['updated_at' => now()]);
        $audit->log($r->user(), 'mobile.review', 'system_configuration', 'MobileResponse', $id, null, ['status' => $row->status, 'remarks' => $row->remarks], $data + ['user' => $row->user_id, 'version' => $row->version]);
        self::wake();

        return ['success' => true];
    }

    public function tracking(Request $r)
    {
        $r->validate(['fingerprint' => 'required|string|size:64']);

        return DB::table('mobile_receipts')->join('users', 'users.id', '=', 'mobile_receipts.user_id')->where('fingerprint', $r->fingerprint)->select('users.name', 'user_id', 'read_at', 'ack_at', 'push')->paginate(50);
    }
}
