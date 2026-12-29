<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

final class MobilePrograms
{
    const TYPES = 'text,number,mobile,email,textarea,date,time,rating,dropdown,multi,radio,checkbox,photo,document,address,heading,information,consent,payment';

    public static function validate(array $s): void
    {
        validator($s, [
            'entries' => 'array|list|max:150',
            'entries.*' => 'array:id,screenName,description,multiple,successEffect,publicWebsite,registration,kind,poll,showAfterSubmit,title,body,status,placement,users,roles,group,starts,ends,priority,pinned,image,images,link,button,video,document,severity,icon,dismissible,ack,push,fields,limit,editable,approval,success,submitLabel,venue,eventDate,terms,amount,paymentLink,gateway,campaign,blocks,category,order,registered,registrationStatus,cohort,opens,closes,enabled,nav',
            'entries.*.screenName' => 'sometimes|required|string|max:24',
            'entries.*.description' => 'nullable|string|max:500',
            'entries.*.id' => 'required|uuid|distinct',
            'entries.*.poll' => 'boolean',
            'entries.*.registration' => ['nullable', 'distinct', 'regex:/^(melava|workshop):[1-9][0-9]{0,17}$/'],
            'entries.*.kind' => 'required|in:Forms,Events,Warnings,Announcements,Notifications,Content,Pages',
            'entries.*.title' => 'required|string|max:120',
            'entries.*.status' => 'required|in:draft,published,archived',
            'entries.*.placement' => 'required|in:home,profile,notifications,popup,fullscreen,events,announcements,navbar',
            'entries.*.group' => 'nullable|in:all,verified,unverified,with-profile,without-profile,bride,groom',
            'entries.*.cohort' => 'nullable|uuid',
            'entries.*.registrationStatus' => 'nullable|in:pending,payment pending,approved,rejected',
            'entries.*.registered' => 'nullable|uuid',
            'entries.*.users' => 'array|list|max:1000', 'entries.*.users.*' => 'integer|exists:users,id',
            'entries.*.roles' => 'array|list', 'entries.*.roles.*' => 'integer|exists:roles,id',
            'entries.*.severity' => 'nullable|in:Information,Reminder,Warning,Important,Restriction,Suspension',
            'entries.*.images' => 'array|list|max:10', 'entries.*.images.*' => ['url:http,https', 'max:1024', new \App\Rules\ApplicationMediaUrl],
            'entries.*.icon' => 'nullable|in:alert-circle,information-circle,warning,heart,calendar,notifications',
            'entries.*.blocks' => 'array|list|max:20', 'entries.*.blocks.*' => 'uuid',
            'entries.*.fields' => 'array|list|max:60',
            'entries.*.fields.*' => 'array:id,type,label,maxMB,placeholder,default,required,visible,options,step,when,equals,min,max,minDate,maxDate',
            'entries.*.successEffect' => 'nullable|in:balloons,confetti,hearts,fireworks,none',
            'entries.*.submitLabel' => 'nullable|string|max:100',
            'entries.*.fields.*.maxMB' => 'nullable|integer|between:1,5',
            'entries.*.fields.*.minDate' => 'nullable|date_format:Y-m-d',
            'entries.*.fields.*.maxDate' => 'nullable|date_format:Y-m-d',
            'entries.*.gateway' => 'nullable|in:bank,razorpay',
            'entries.*.campaign' => 'nullable|integer|exists:melava_campaigns,id',
            'entries.*.amount' => 'nullable|integer|min:0|max:1000000',
            'entries.*.limit' => 'nullable|integer|min:1|max:1000000',
            'entries.*.priority' => 'nullable|integer|min:0|max:9999',
            'entries.*.order' => 'nullable|integer|min:0|max:9999',
            'policy' => 'array:login,minVersion,latestVersion,updateUrl,termsContent,privacyContent,font,profileRequired,candidateVisibility,sessionMinutes,cohorts,photoPrompt,photoDismiss,photoReminder,photoMain,photoFull,photoHalf,photoExtra,photoLimit,photoTitle,photoDescription,successTitle,successDescription,successButton,successEffect,melavaSuccess,paymentSuccess,pushSuccess',
            'policy.termsContent' => 'nullable|string|max:50000',
            'policy.privacyContent' => 'nullable|string|max:50000',
            'policy.pushSuccess' => 'sometimes|required|string|max:5000',
            'policy.photoPrompt' => 'boolean', 'policy.photoDismiss' => 'boolean',
            'policy.photoReminder' => 'in:launch,daily,weekly',
            'policy.photoMain' => 'boolean', 'policy.photoFull' => 'boolean',
            'policy.photoHalf' => 'boolean', 'policy.photoExtra' => 'boolean',
            'policy.photoLimit' => 'integer|min:1|max:4',
            'policy.photoTitle' => 'nullable|string|max:120',
            'policy.photoDescription' => 'nullable|string|max:500',
            'policy.successTitle' => 'sometimes|required|string|max:120',
            'policy.successDescription' => 'sometimes|required|string|max:5000',
            'policy.successButton' => 'sometimes|required|string|max:64',
            'policy.successEffect' => 'sometimes|required|in:balloons,confetti,hearts,fireworks,none',
            'policy.melavaSuccess' => 'sometimes|required|string|max:5000',
            'policy.paymentSuccess' => 'sometimes|required|string|max:5000',
            'policy.cohorts' => 'array|list|max:50',
            'policy.cohorts.*' => 'array:id,title,users,roles',
            'policy.cohorts.*.id' => 'required|uuid|distinct',
            'policy.cohorts.*.title' => 'required|string|max:80',
            'policy.cohorts.*.users' => 'array|list|max:1000',
            'policy.cohorts.*.users.*' => 'integer|exists:users,id',
            'policy.cohorts.*.roles' => 'array|list',
            'policy.cohorts.*.roles.*' => 'integer|exists:roles,id',
            'policy.login' => 'boolean', 'policy.profileRequired' => 'boolean', 'policy.sessionMinutes' => 'nullable|integer|min:5|max:43200',
            'policy.candidateVisibility' => 'sometimes|required|in:pending,verified,both',
            'policy.font' => 'in:Poppins,System', 'policy.updateUrl' => 'nullable|url:https|max:1024',
            'policy.minVersion' => ['nullable', 'regex:/^\d{1,4}(?:\.\d{1,4}){0,2}$/'],
            'policy.latestVersion' => ['nullable', 'regex:/^\d{1,4}(?:\.\d{1,4}){0,2}$/'],
        ] + collect(['starts', 'ends', 'eventDate', 'opens', 'closes'])->mapWithKeys(fn ($k) => ["entries.*.$k" => 'nullable|date_format:Y-m-d\TH:i'])->all()
        + collect(['body', 'terms', 'success', 'venue', 'category', 'button'])->mapWithKeys(fn ($k) => ["entries.*.$k" => 'nullable|string|max:5000'])->all()
        + collect(['image', 'video', 'document'])->mapWithKeys(fn ($k) => ["entries.*.$k" => ['nullable', 'url:http,https', 'max:1024', new \App\Rules\ApplicationMediaUrl]])->all()
        + collect(['link', 'paymentLink'])->mapWithKeys(fn ($k) => ["entries.*.$k" => 'nullable|url:https|max:1024'])->all()
        + collect(['multiple','publicWebsite','showAfterSubmit','pinned', 'dismissible', 'ack', 'push', 'editable', 'approval', 'enabled', 'nav'])->mapWithKeys(fn ($k) => ["entries.*.$k" => 'boolean'])->all())->validate();
        $tabs = 0;
        foreach (['index','matches','interests','profile'] as $key) {
            $settings = $s['items'][$key] ?? [];
            if (($settings['enabled'] ?? true) && ($settings['visible'] ?? true) && ($settings['nav'] ?? true) && ($settings['bottom'] ?? true)) $tabs++;
        }
        $p = $s['policy'] ?? [];
        abort_if((! empty($p['minVersion']) || ! empty($p['latestVersion'])) && empty($p['updateUrl']), 422, 'Enter the update URL.');
        foreach ($s['entries'] ?? [] as $e) {
            if ($e['kind'] === 'Pages') {
                if ($e['placement'] === 'navbar' && $e['status'] === 'published' && ($e['enabled'] ?? true)) {
                    abort_if(++$tabs > 5, 422, 'The navigation bar supports five tabs. Disable a tab or choose Popup Screen.');
                }
                if (!empty($e['image'])) {
                    $path = 'application-media/'.basename($e['image']);
                    $disk = \Illuminate\Support\Facades\Storage::disk('public');
                    abort_unless(preg_match('/^application-media\/[a-zA-Z0-9]{40}\.(jpg|jpeg|png|webp)$/iD', $path)
                        && $disk->exists($path) && $disk->size($path) <= 5242880
                        && in_array($disk->mimeType($path), ['image/jpeg','image/png','image/webp'], true)
                        && url($disk->url($path)) === $e['image'], 422, 'Upload a JPG, PNG or WebP image up to 5 MB.');
                }
                abort_unless(in_array($e['placement'], ['navbar','popup'], true),422,'Choose Nav Bar or Popup Screen for a custom screen.');
            } else {
                abort_if($e['placement'] === 'navbar',422,'Nav Bar is reserved for custom screens.');
            }
            abort_if(!empty($e['multiple']) && ($e['kind'] !== 'Forms' || !empty($e['poll']) || !empty($e['amount'])), 422, 'Only free forms can accept multiple responses.');
            abort_if(!empty($e['publicWebsite']) && !self::guestAllowed($e), 422, 'Public forms must be free and open to everyone. Turn off public access to restrict the audience.');
            abort_if(! empty($e['cohort']) && ! in_array($e['cohort'], array_column($p['cohorts'] ?? [], 'id'), true), 422, 'Unknown membership group.');
            foreach ([['starts', 'ends'], ['opens', 'closes']] as [$a,$b]) {
                abort_if(! empty($e[$a]) && ! empty($e[$b]) && $e[$a] >= $e[$b], 422, 'Closing time must be after opening.');
            }
            if (! empty($e['blocks'])) {
                abort_unless($e['kind'] === 'Pages' && ! array_diff($e['blocks'], collect($s['entries'])->whereIn('kind', ['Forms', 'Events', 'Content', 'Announcements'])->pluck('id')->all()), 422, 'Choose registered content blocks.');
            }
            if (! empty($e['registration'])) {
                abort_if($e['kind'] !== 'Events' || ! empty($e['fields']) || ! empty($e['amount']) || ! empty($e['campaign']) || ! empty($e['link']), 422, 'Use the original registration form and payment flow.');
            }
            $form = in_array($e['kind'], ['Forms', 'Events']);
            abort_if(! $form && ! empty($e['fields']), 422, 'Only forms and events can collect answers.');
            if (! empty($e['campaign'])) {
                $campaign = DB::table('melava_campaigns')->find($e['campaign']);
                abort_if($e['kind'] !== 'Events' || $campaign->currency !== 'INR' || (float) $campaign->registration_fee !== (float) ($e['amount'] ?? 0), 422, 'Match the selected Melava fee in INR.');
            }
            $gateway = ($e['gateway'] ?? 'bank') === 'razorpay';
            abort_if($gateway && ! empty($e['amount']) && $e['status'] === 'published' && (! config('services.mobile_razorpay.key') || ! config('services.mobile_razorpay.secret')), 422, 'Configure mobile Razorpay credentials before publishing.');
            abort_if(! empty($e['amount']) && (! $form || (! $gateway && empty($e['paymentLink']))), 422, 'Paid registrations need a payment URL.');
            abort_if(! empty($e['push']) && $e['kind'] !== 'Notifications', 422);
            abort_if(! empty($e['ack']) && ! in_array($e['kind'], ['Warnings', 'Announcements', 'Notifications']), 422);
            if (! empty($e['poll'])) {
                $question = $e['fields'][0] ?? [];
                $choices = array_map('trim', explode(',', is_string($question['options'] ?? null) ? $question['options'] : ''));
                if ($prior = DB::table('mobile_responses')->where('entry', $e['id'])->value('schema')) {
                    $snapshot = json_decode($prior, true);
                    abort_if(($snapshot['fields'][0]['label'] ?? null) !== ($question['label'] ?? null) || ($snapshot['fields'][0]['id'] ?? null) !== ($question['id'] ?? null) || ($snapshot['fields'][0]['options'] ?? null) !== ($question['options'] ?? null), 422, 'Votes already exist. Duplicate the poll to change the question or choices.');
                }
                abort_if($e['kind'] !== 'Forms' || ! empty($e['amount']) || ! empty($e['editable']) || ! empty($e['approval']) ||
                    count($e['fields'] ?? []) !== 1 || ($question['type'] ?? null) !== 'radio' || empty($question['required']) ||
                    ! ($question['visible'] ?? true) || ! empty($question['when']) || isset($question['default']) ||
                    count($choices) < 2 || count($choices) > 20 || in_array('', $choices, true) || count(array_unique(array_map('mb_strtolower', $choices))) !== count($choices),
                    422, 'Use one required poll question with 2 to 20 distinct choices.');
            }
            $seen = [];
            $step = 1;
            foreach ($e['fields'] ?? [] as $f) {
                validator($f, ['id' => ['required', 'regex:/^f[a-z0-9]{5,48}$/'], 'type' => 'required|in:'.self::TYPES, 'label' => 'required|string|max:500', 'placeholder' => 'nullable|string|max:240', 'default' => 'nullable|string|max:500', 'step' => 'integer|between:1,20', 'visible' => 'boolean', 'required' => 'boolean', 'options' => 'nullable|string|max:1500', 'when' => 'nullable|string', 'equals' => 'nullable|string|max:240', 'min' => 'nullable|integer|between:0,5000', 'max' => 'nullable|integer|between:0,5000'])->validate();
                abort_if(!empty($f['minDate']) && !empty($f['maxDate']) && $f['minDate'] > $f['maxDate'], 422, 'Earliest date must precede the latest date.');
                abort_if(isset($seen[$f['id']]) || (! empty($f['when']) && (! isset($seen[$f['when']]) || ! filled($f['equals'] ?? null))) || ($f['step'] ?? 1) < $step || ($f['min'] ?? 0) > ($f['max'] ?? 5000), 422, 'Check field order, steps, conditions and limits.');
                abort_if(in_array($f['type'], ['dropdown', 'multi', 'radio']) && ! filled($f['options'] ?? null), 422, 'Add choices.');
                abort_if($f['type'] === 'payment' && empty($e['amount']), 422, 'Configure payment before using this field.');
                $seen[$f['id']] = true;
                $step = $f['step'] ?? 1;
            }
        }
    }

    public static function guestAllowed(array $e): bool
    {
        return $e['kind'] === 'Forms' && !in_array($e['placement'], ['profile','notifications'], true) && ($e['group'] ?? 'all') === 'all'
            && !array_filter(array_intersect_key($e, array_flip([
                'users','roles','cohort','registered','registrationStatus','campaign','registration','amount'
            ])));
    }

    public static function publicEntry(array $e): array
    {
        unset($e['users'],$e['roles'],$e['group'],$e['registered'],$e['registrationStatus'],$e['cohort']);

        return $e;
    }

    public static function matches($user, string $group): bool
    {
        return match ($group) {
            'verified' => strtolower($user->profile?->verification_status ?? '') === 'completed',
            'unverified' => strtolower($user->profile?->verification_status ?? '') !== 'completed',
            'with-profile' => (bool) $user->profile_id,'without-profile' => ! $user->profile_id,
            'bride','groom' => strtolower($user->profile?->groomorbride ?? '') === $group,default => true
        };
    }

    public static function clock(): string
    {
        return now('Asia/Kolkata')->format('Y-m-d\TH:i');
    }

    private static function eventMeta(string $type, object $row): array
    {
        return array_filter([
            'type' => $type,
            'id' => (int) ($row->id ?? 0),
            'title' => isset($row->title) ? (string) $row->title : null,
            'description' => isset($row->description) && $row->description !== null ? (string) $row->description : null,
            'start_date' => isset($row->start_date) && $row->start_date ? (string) $row->start_date : null,
            'end_date' => isset($row->end_date) && $row->end_date ? (string) $row->end_date : null,
            'fee' => isset($row->registration_fee) && $row->registration_fee !== null ? (float) $row->registration_fee : null,
            'currency' => isset($row->currency) && $row->currency ? (string) $row->currency : null,
        ], fn ($value) => $value !== null);
    }

    public static function resolve($user, array $entries, array $items, array $cohorts = [], ?string $guestKey = null): array
    {
        if (!$user) {
            abort_unless($guestKey, 403);
            $entries = array_filter($entries, fn ($e) => !empty($e['publicWebsite']) && self::guestAllowed($e));
        }
        $registrations = [];
        foreach (['melava' => 'melava_campaigns', 'workshop' => 'workshop_events'] as $type => $table) {
            $ids = [];
            foreach ($entries as $entry) {
                if (str_starts_with($entry['registration'] ?? '', $type.':')) {
                    $ids[] = explode(':', $entry['registration'])[1];
                }
            }
            if ($ids) {
                $registrations[$type] = DB::table($table)->where('status', 'active')->whereIn('id', $ids)->get()->keyBy('id');
            }
        }
        $melavaRegistered = collect();
        $melavaIds = isset($registrations['melava']) ? $registrations['melava']->keys()->all() : [];
        foreach ($entries as $entry) {
            if (! empty($entry['campaign'])) {
                $melavaIds[] = (int) $entry['campaign'];
            }
        }
        $melavaIds = array_values(array_unique($melavaIds));
        if ($user && $user->profile_id && $melavaIds) {
            $melavaRegistered = DB::table('profile_melava_registrations')
                ->where('profile_id', $user->profile_id)
                ->whereIn('melava_campaign_id', $melavaIds)
                ->get(['melava_campaign_id', 'payment_verified'])
                ->keyBy('melava_campaign_id');
        }
        $result = [];
        $restriction = null;
        $now = self::clock();
        $responses = DB::table('mobile_responses')->where($user ? 'user_id' : 'guest_key', $user?->id ?? $guestKey)->orderBy('id')->get(['entry', 'id', 'remarks', 'status', 'verified_at'])->keyBy('entry');
        $receipts = !$user ? collect() : DB::table('mobile_receipts')->where('user_id', $user->id)->get()->keyBy('fingerprint');
        foreach ($entries as $e) {
            if ($e['status'] !== 'published' || ! ($e['enabled'] ?? true) || ($e['starts'] ?? '') > $now || ($e['ends'] ?? '9999') <= $now) {
                continue;
            }
            if (! empty($e['users']) && ! in_array($user->id, $e['users'])) {
                continue;
            }
            if (! empty($e['roles']) && ! in_array($user->role_id, $e['roles'])) {
                continue;
            }
            if (! empty($e['registered']) && ! isset($responses[$e['registered']])) {
                continue;
            }
            if (! empty($e['registered']) && ! empty($e['registrationStatus']) && $responses[$e['registered']]->status !== $e['registrationStatus']) {
                continue;
            }
            if (! empty($e['cohort'])) {
                $group = collect($cohorts)->firstWhere('id', $e['cohort']);
                if (! $group || empty($group['users']) && empty($group['roles'])) {
                    continue;
                }
                if (! empty($group['users']) && ! in_array($user->id, $group['users'])) {
                    continue;
                }
                if (! empty($group['roles']) && ! in_array($user->role_id, $group['roles'])) {
                    continue;
                }
            }
            if (! self::matches($user, $e['group'] ?? 'all')) {
                continue;
            }
            if ($e['kind'] === 'Pages') {
                if (!$user || !isset($items['index'])) continue;
                $e['dismissible'] = true;
                $e['screenName'] ??= $e['title'];
            }
            $e = self::publicEntry($e);
            $e['fingerprint'] = hash('sha256', json_encode($e));
            $r = $receipts[$e['fingerprint']] ?? null;
            $e['read'] = (bool) $r?->read_at;
            $e['acknowledged'] = (bool) $r?->ack_at;
            if ($e['kind'] === 'Warnings' && in_array($e['severity'] ?? '', ['Restriction', 'Suspension'])) {
                if ($restriction !== 'Suspension') {
                    $restriction = $e['severity'];
                }
                $e['placement'] = 'fullscreen';
                $e['dismissible'] = false;
            } elseif ($user && ! isset($items[match ($e['placement']) {
                'notifications' => 'notifications','profile' => 'profile','home','events','announcements','navbar' => 'index',default => 'support'
            }]) && ! in_array($e['placement'], ['popup', 'fullscreen'])) {
                continue;
            }
            if (! empty($e['registration'])) {
                [$type,$id] = explode(':', $e['registration']);
                if (! isset($registrations[$type][$id]) || ($type === 'melava' && ! isset($items['event-payments']))) {
                    continue;
                }
                // Expose a link card, never a second submission endpoint.
                $e['kind'] = 'Pages';
                $e['button'] = $e['button'] ?? 'Register';
                $e['link'] = url($type === 'melava' ? '/melava-registration' : '/workshop-registration').'?'.($type === 'melava' ? 'campaign' : 'workshop').'='.$id;
                $e['open'] = ($e['opens'] ?? '') <= $now && ($e['closes'] ?? '9999') > $now;
                $event = self::eventMeta($type, $registrations[$type][$id]);
                if ($type === 'melava' && isset($melavaRegistered[$id])) {
                    $event['registered'] = true;
                    $event['payment_status'] = ! empty($melavaRegistered[$id]->payment_verified) ? 'paid' : 'pending';
                }
                $e['event'] = $event;
            } elseif (in_array($e['kind'], ['Forms', 'Events'])) {
                $campaign = null;
                if (! empty($e['campaign'])) {
                    $campaign = DB::table('melava_campaigns')->where('id', $e['campaign'])->first();
                    if (! $campaign || ($campaign->status ?? 'active') !== 'active' || ! $user->profile_id || ! isset($items['event-payments'])) {
                        continue;
                    }
                }
                $e['fields'] ??= [];
                if ($campaign) {
                    $e['event'] = self::eventMeta('melava', $campaign);
                    if (isset($melavaRegistered[$campaign->id])) {
                        $e['event']['registered'] = true;
                        $e['event']['payment_status'] = ! empty($melavaRegistered[$campaign->id]->payment_verified) ? 'paid' : 'pending';
                    }
                }
                $e['response'] = $responses[$e['id']] ?? null;
                if (!empty($e['multiple']) && $e['response']) {
                    // A refreshed form can be submitted again, but a retry of the old request cannot.
                    $e['fingerprint'] = hash('sha256', $e['fingerprint'].':'.$e['response']->id);
                    $e['response'] = null;
                }
                if ($e['kind'] === 'Forms' && $e['response'] && $e['response']->status !== 'payment pending') {
                    if (!($e['showAfterSubmit'] ?? false)) {
                        continue;
                    }
                    // Return a receipt card without answers, review status or submission controls.
                    $receipt = array_intersect_key($e,array_flip(['id','title','placement','icon','order','priority','pinned','image','read','acknowledged']));
                    $receipt['kind']='Pages';
                    $receipt['submittedForm']=true;
                    $receipt['body']=$e['success'] ?? (!empty($e['poll'])?'Vote recorded.':'Thank you for your response.');
                    $receipt['fingerprint']=hash('sha256','submitted:'.$e['fingerprint']);
                    $receipt['read']=(bool)($receipts[$receipt['fingerprint']]??null)?->read_at;
                    $result[]=$receipt;
                    continue;
                }
                $e['open'] = ($e['opens'] ?? '') <= $now && ($e['closes'] ?? '9999') > $now;
            }
            $result[] = $e;
        }
        usort($result, fn ($a, $b) => [$b['pinned'] ?? false, $b['priority'] ?? 0, $a['order'] ?? 0] <=> [$a['pinned'] ?? false, $a['priority'] ?? 0, $b['order'] ?? 0]);
        $allowed = array_column($result, 'id');
        foreach ($result as &$item) {
            if (isset($item['blocks'])) {
                $item['blocks'] = array_values(array_intersect($item['blocks'], $allowed));
            }
        }

        return [$result, $restriction];
    }
}
