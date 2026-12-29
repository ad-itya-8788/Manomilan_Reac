<?php

namespace App\Support;

use App\Http\Controllers\Mobile\ProgramController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

final class MobileCheckout
{
    public static function register(array $entry, int $userId): void
    {
        if (empty($entry['campaign'])) {
            return;
        }
        $profile = DB::table('users')->where('id', $userId)->value('profile_id');
        $campaign = DB::table('melava_campaigns')->lockForUpdate()->find($entry['campaign']);
        abort_unless($profile && $campaign && $campaign->status === 'active' && $campaign->currency === 'INR' && (float) $campaign->registration_fee === (float) ($entry['amount'] ?? 0), 409, 'Campaign details changed. Contact support.');
        $key = ['profile_id' => $profile, 'melava_campaign_id' => $campaign->id];
        abort_if(DB::table('profile_melava_registrations')->where($key)->exists(), 409, 'Profile already registered for this Melava.');
        DB::table('profile_melava_registrations')->insert($key + ['payment_verified' => true, 'created_at' => now(), 'updated_at' => now()]);
    }

    public static function check(int $id, bool $create = false): array
    {
        return DB::transaction(function () use ($id, $create) {
            $row = DB::table('mobile_responses')->lockForUpdate()->find($id);
            abort_unless($row, 404);
            $e = json_decode($row->schema, true);
            abort_unless(($e['gateway'] ?? null) === 'razorpay' && ! empty($e['amount']), 403);
            if ($row->verified_at) {
                return ['paid' => true];
            }
            abort_unless($row->status === 'payment pending', 409);
            $credentials = config('services.mobile_razorpay');
            abort_unless($credentials['key'] && $credentials['secret'], 503);
            $client = Http::withBasicAuth($credentials['key'], $credentials['secret'])->timeout(8)->withoutRedirecting();
            $url = 'https://api.razorpay.com/v1/payment_links';
            $ref = 'mm-'.$row->id.'-'.$row->entry;
            $amount = (int) $e['amount'] * 100;
            $payload = ['reference_id' => $ref, 'amount' => $amount, 'currency' => 'INR'];
            if (! $row->payment_ref) {
                abort_unless($create, 409);
                $res = $client->post($url, $payload + ['description' => 'Registration #'.$row->id, 'accept_partial' => false]);
            } else {
                abort_unless(preg_match('/^plink_[a-zA-Z0-9]+$/', $row->payment_ref), 409);
                $res = $client->get($url.'/'.$row->payment_ref);
            }
            abort_unless($res->successful(), 502, 'Payment provider unavailable. Please retry.');
            $link = $res->json();
            foreach ($payload as $k => $v) {
                abort_unless(($link[$k] ?? null) === $v, 409, 'Payment details do not match.');
            }
            abort_unless(preg_match('/^plink_[a-zA-Z0-9]+$/', $link['id'] ?? '') && (! $row->payment_ref || $row->payment_ref === $link['id']), 409);
            $data = ['payment_ref' => $link['id'], 'updated_at' => now()];
            $paid = ($link['status'] ?? '') === 'paid' && ($link['amount_paid'] ?? 0) === $amount;
            if ($paid) {
                $data['verified_at'] = now();
                $data['status'] = ($e['approval'] ?? false) ? 'pending' : 'approved';
                if ($data['status'] === 'approved') {
                    self::register($e, $row->user_id);
                }
                ProgramController::wake();
            }
            DB::table('mobile_responses')->where('id', $id)->update($data);
            $short = $link['short_url'] ?? '';

            return ['paid' => $paid, 'url' => ! $paid && str_starts_with($short, 'https://') ? $short : null];
        });
    }

    public function reconcile(): void
    {
        foreach (DB::table('mobile_responses')->where('status', 'payment pending')->where('payment_ref', 'like', 'plink_%')->orderBy('updated_at')->limit(50)->pluck('id') as $id) {
            try {
                self::check($id);
            } catch (\Throwable $error) {
                report($error);
            }
        }
    }
}
