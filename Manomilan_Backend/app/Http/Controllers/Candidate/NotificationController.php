<?php

namespace App\Http\Controllers\Candidate;

use App\Models\CandidateNotification;
use App\UserInterest;
use App\Support\MemberAlerts;
use App\Support\MobileProfileVisibility;
use Illuminate\Http\Request;
use Throwable;

class NotificationController extends CandidateController
{
    public function inbox(int $id)
    {
        $query = CandidateNotification::where('user_id',$id);
        if (!request()->is('api/v1/mobile/*')) return $query;
        $cfg = request()->attributes->get('mobile.effective');
        if (!$cfg) return $query->whereRaw('1=0');
        if (request()->is('api/v1/mobile/notifications','api/v1/mobile/notifications/unread-count')) MemberAlerts::programs(request()->user(), $cfg);
        $disabled = array_filter(array_keys(MemberAlerts::TYPES),fn($type)=>!MemberAlerts::enabled($cfg,$type));
        $entries = collect($cfg['entries'])->pluck('id')->map(fn($id)=>'entry:'.$id);
        return $query->whereNotIn('type',$disabled)->where(fn($q)=>$q->whereNotIn('type',['announcement','event'])->orWhereIn('event_key',$entries));
    }

    public function index(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $filters = $request->validate([
                'filter' => ['nullable', 'in:all,unread,read'],
                'category' => ['nullable', 'in:all,interests,matches,system'],
                'type' => ['nullable', 'string', 'max:50'],
                'page' => ['nullable', 'integer', 'min:1'],
                'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
            ]);

            $query = $this->inbox($user->id)->with('user');

            if (($filters['filter'] ?? 'all') === 'unread') {
                $query->whereNull('read_at');
            }
            if (($filters['filter'] ?? 'all') === 'read') {
                $query->whereNotNull('read_at');
            }
            if (! empty($filters['type'])) {
                $query->where('type', $filters['type']);
            }

            $category = $filters['category'] ?? 'all';
            if ($category === 'interests') {
                $query->where(function ($categoryQuery) {
                    $categoryQuery->whereRaw('LOWER(type) LIKE ?', ['%interest%'])
                        ->orWhereRaw('LOWER(type) LIKE ?', ['%connect%']);
                });
            } elseif ($category === 'matches') {
                $query->whereRaw('LOWER(type) LIKE ?', ['%match%']);
            } elseif ($category === 'system') {
                $query->whereRaw('LOWER(type) NOT LIKE ?', ['%interest%'])
                    ->whereRaw('LOWER(type) NOT LIKE ?', ['%connect%'])
                    ->whereRaw('LOWER(type) NOT LIKE ?', ['%match%']);
            }

            $paginator = $query->latest()->orderByDesc('id')->paginate((int) ($filters['per_page'] ?? 12));
            $paginator->setCollection(
                $paginator->getCollection()->map(fn (CandidateNotification $notification) => $this->present($notification))
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'notifications' => $paginator->items(),
                    'pagination' => [
                        'current_page' => $paginator->currentPage(),
                        'last_page' => $paginator->lastPage(),
                        'per_page' => $paginator->perPage(),
                        'total' => $paginator->total(),
                        'from' => $paginator->firstItem() ?: 0,
                        'to' => $paginator->lastItem() ?: 0,
                    ],
                    'unread_count' => $this->generalUnreadQuery($user->id)->count(),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load notifications right now.',
            ], 500);
        }
    }

    public function unreadCount(Request $request)
    {
        try {
            $user = $this->candidate($request);

            return response()->json([
                'success' => true,
                'data' => [
                    'unread_count' => $this->generalUnreadQuery($user->id)->count(),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load your notification count right now.',
            ], 500);
        }
    }

    public function markRead(Request $request, int $id)
    {
        try {
            $user = $this->candidate($request);
            $notification = $this->inbox($user->id)->find($id);

            if (! $notification) {
                return response()->json([
                    'success' => false,
                    'message' => 'Notification not found.',
                ], 404);
            }

            if (! $notification->read_at) {
                $notification->read_at = now();
                $notification->save();
            }

            return response()->json([
                'success' => true,
                'message' => 'Notification marked as read.',
                'data' => [
                    'notification' => $this->present($notification),
                    'unread_count' => $this->generalUnreadQuery($user->id)->count(),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to update this notification right now.',
            ], 500);
        }
    }

    public function markAllRead(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $this->generalUnreadQuery($user->id)->update(['read_at' => now()]);

            return response()->json([
                'success' => true,
                'message' => 'All notifications marked as read.',
                'data' => ['unread_count' => 0],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to update your notifications right now.',
            ], 500);
        }
    }

    public function destroy(Request $request, int $id)
    {
        try {
            $user = $this->candidate($request);
            $notification = $this->inbox($user->id)->find($id);

            if (! $notification) {
                return response()->json([
                    'success' => false,
                    'message' => 'Notification not found.',
                ], 404);
            }

            if ($notification->event_key) $notification->update(['dismissed_at'=>now(),'read_at'=>now()]);
            else $notification->delete();

            return response()->json([
                'success' => true,
                'message' => 'Notification removed.',
                'data' => [
                    'unread_count' => $this->generalUnreadQuery($user->id)->count(),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to remove this notification right now.',
            ], 500);
        }
    }

    private function present(CandidateNotification $notification): array
    {
        $data = $notification->data ?: [];
        if ($notification->type === 'interest_received' && ! empty($data['interest_id'])) {
            $interest = UserInterest::with(['user.profile'])
                ->whereKey((int) $data['interest_id'])
                ->where('profile_id', $notification->user?->profile_id)
                ->first();

            if ($interest?->user?->profile) {
                $senderProfile = $interest->user->profile;
                $senderPhoto = $senderProfile->photoPath('profile_photo');
                $data = array_merge($data, [
                    'profile_id' => $senderProfile->id,
                    'actor_profile_id' => $senderProfile->id,
                    'actor_user_id' => $interest->user_id,
                    'actor_name' => $senderProfile->full_name ?: $interest->user->name ?: 'A candidate',
                    'actor_photo_url' => $senderPhoto ? $this->fileUrl($senderPhoto) : '',
                ]);
            }

        }

        $message = $notification->message;
        if (request()->is('api/v1/mobile/*') && in_array($notification->type,['interest_received','interest_accepted','interest_declined','profile_visit','profile_like'],true)) {
            $items = request()->attributes->get('mobile.effective')['items'];
            $id = $data['actor_profile_id'] ?? $data['profile_id'] ?? null;
            $data = array_intersect_key($data,['interest_id'=>true]);
            $actor = $id && isset($items['detail']) ? MobileProfileVisibility::apply(\App\Profile::where('status','active'),request())->find($id) : null;
            $message = match($notification->type) {
                'interest_received'=>'You received an interest request.',
                'interest_accepted'=>'Your interest request was accepted.',
                'interest_declined'=>'Your interest request was declined.',
                default=>$message,
            };
            if ($actor && $actor->birth_date && \Illuminate\Support\Carbon::parse($actor->birth_date)->age >= ($this->profileGender($actor)==='groom'?21:18)
                && $actor->user && \App\Support\AccessControl::accountAllowed($actor->user,'APP')) {
                $data['actor_profile_id']=$actor->id;
                if (isset($items['detail.gallery']) && ($photo=$actor->photoPath('profile_photo'))) $data['actor_photo_url']=$this->fileUrl($photo);
            }
        }
        return [
            'id' => $notification->id,
            'type' => $notification->type,
            'title' => $notification->title,
            'message' => $message,
            'data' => $data,
            'read' => $notification->read_at !== null,
            'read_at' => optional($notification->read_at)->toIso8601String(),
            'created_at' => optional($notification->created_at)->toIso8601String(),
        ];
    }

    private function generalUnreadQuery(int $userId)
    {
        $query = $this->inbox($userId)->whereNull('read_at');
        if (request()->is('api/v1/mobile/*')) {
            return $query;
        }

        return $query
            ->whereRaw('LOWER(type) NOT LIKE ?', ['%interest%'])
            ->whereRaw('LOWER(type) NOT LIKE ?', ['%connect%']);
    }
}
