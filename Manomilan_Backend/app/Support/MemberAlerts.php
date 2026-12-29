<?php
namespace App\Support;

use App\Models\CandidateNotification as Notice;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

final class MemberAlerts
{
    public const TYPES = [
        'profile_visit'=>'visits', 'profile_like'=>'likes', 'interest_received'=>'requests',
        'interest_accepted'=>'acceptances', 'document_verification_rejected'=>'verification',
        'verification_approved'=>'verification', 'announcement'=>'announcements', 'event'=>'events',
    ];

    public static function enabled(array $cfg, string $type): bool
    {
        $required = match($type) {
            'profile_visit'=>'index.visitors', 'interest_received','interest_accepted'=>'interests',
            'verification_approved','document_verification_rejected'=>'profile.verification',
            default=>'notifications',
        };
        return isset($cfg['items'][$required], $cfg['items']['notifications']) && (!isset(self::TYPES[$type]) ||
            isset($cfg['items']['notifications.'.self::TYPES[$type]]));
    }

    public static function once(User $user, string $type, string $key, string $title, string $body, array $data): void
    {
        if (!SchemaState::hasColumn('candidate_notifications','event_key')) return;
        Notice::withoutGlobalScopes()->firstOrCreate(['user_id'=>$user->id,'event_key'=>$key],
            ['type'=>$type,'title'=>$title,'message'=>$body,'data'=>$data]);
    }

    public static function programs(User $user, array $cfg): void
    {
        foreach ($cfg['entries'] ?? [] as $entry) {
            $type = match ($entry['kind']) {
                'Announcements'=>'announcement', 'Events'=>'event', default=>null,
            };
            if (!$type || !self::enabled($cfg,$type) || ($entry['read'] ?? false)) continue;
            self::once($user,$type,'entry:'.$entry['id'],$entry['title'],
                $type==='event' ? 'Open event details and registration.' : 'Read the latest announcement.',
                ['entry'=>$entry['id']]);
        }
    }

    public static function deliver(): void
    {
        // Only opted-in devices need program fan-out before the next inbox request.
        $revision = MobilePolicy::current();
        if (collect($revision['settings']['entries'])->whereIn('kind',['Announcements','Events'])->isNotEmpty()) {
            User::whereIn('id', DB::table('mobile_devices')->where('updated_at','>',now()->subDays(30))->select('user_id'))
                ->eachById(function ($user) use ($revision) {
                    if (AccessControl::accountAllowed($user,'APP')) self::programs($user,MobilePolicy::effective($user,$revision,'APP'));
                });
        }
        Notice::where('delivery','pending')->whereNull('read_at')->eachById(function ($notice) use ($revision) {
            $user = $notice->user;
            $cfg = $user && AccessControl::accountAllowed($user,'APP') ? MobilePolicy::effective($user,$revision,'APP') : [];
            $tokens = DB::table('mobile_devices')->where('user_id',$notice->user_id)->where('updated_at','>',now()->subDays(30))->distinct()->pluck('token');
            $entry = $notice->data['entry'] ?? null;
            if (!$tokens->count() || !self::enabled($cfg,$notice->type) || !isset($cfg['items']['notifications.push']) ||
                $cfg['theme']['maintenance'] || $cfg['restriction'] || $cfg['ackRequired'] ||
                ($entry && !collect($cfg['entries'])->contains('id',$entry))) {
                $notice->update(['delivery'=>'skipped']);
                return;
            }
            if (!Notice::whereKey($notice->id)->whereNull('read_at')->where('delivery','pending')->update(['delivery'=>'sending'])) return;
            try {
                $payload = $tokens->map(fn($token)=>['to'=>$token,'title'=>'Aaryans Manomilan',
                    'body'=>'You have a new update. Open your inbox to view it.',
                    'data'=>['notificationId'=>$notice->id,'recipient'=>$user->id]])->all();
                $tickets = Http::timeout(8)->post('https://exp.host/--/api/v2/push/send',$payload)->throw()->json('data');
                $status = collect($tickets)->where('status','ok')->count() === count($payload) ? 'queued' : 'failed';
            } catch (\Throwable $e) { $status = 'failed'; }
            $notice->update(['delivery'=>$status]);
        });
    }
}
