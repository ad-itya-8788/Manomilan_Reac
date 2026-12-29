<?php

namespace App\Http\Controllers\Candidate;

use App\Http\Requests\Candidate\RespondInterestRequest;
use App\Http\Requests\Candidate\SendInterestRequest;
use App\Models\User;
use App\Profile;
use App\Support\MobileProfileVisibility;
use App\Support\SchemaState;
use App\UserInterest;
use Illuminate\Http\Request;
use Throwable;

class InterestController extends CandidateController
{
    public function received(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $me = $this->matchingProfile($request, $user);
            $preference = $me->exists ? $me->preference : $user->preference;
            $filters = $request->validate([
                'status' => ['nullable', 'in:pending,accepted,rejected,declined'],
                'q' => ['nullable', 'string', 'max:100'],
                'page' => ['nullable', 'integer', 'min:1'],
                'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
            ]);

            $query = UserInterest::with($this->interestRelations('received'))
                ->where('profile_id', $me->id);
            if (MobileProfileVisibility::mode($request) !== 'both') {
                $query->whereHas('user.profile', fn ($profile) => MobileProfileVisibility::apply($profile, $request));
            }
            $this->applyStatus($query, $filters['status'] ?? null);

            if (! empty($filters['q'])) {
                $term = '%'.trim($filters['q']).'%';
                $query->whereHas('user.profile', function ($inner) use ($term) {
                    $inner->where('full_name', 'like', $term)
                        ->orWhere('reg_id', 'like', $term)
                        ->orWhere('phone', 'like', $term)
                        ->orWhereHas('employments', fn ($employment) => $employment->where('profession', 'like', $term));
                });
            }

            $paginator = $query->latest()->paginate((int) ($filters['per_page'] ?? 10));
            $paginator->setCollection(
                $paginator->getCollection()
                    ->map(fn (UserInterest $interest) => $this->presentInterest($interest, 'received', $me, $preference))
                    ->values()
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'interests' => $paginator->items(),
                    'pagination' => $this->pagination($paginator),
                    'counts' => $this->counts($me, $user->id),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json(['success' => false, 'message' => 'Unable to load received interests right now.'], 500);
        }
    }

    public function sent(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $me = $this->matchingProfile($request, $user);
            $preference = $me->exists ? $me->preference : $user->preference;
            $filters = $request->validate([
                'q' => ['nullable', 'string', 'max:100'],
                'page' => ['nullable', 'integer', 'min:1'],
                'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
            ]);

            $query = UserInterest::with($this->interestRelations('sent'))
                ->where('user_id', $user->id);
            if (MobileProfileVisibility::mode($request) !== 'both') {
                $query->whereHas('profile', fn ($profile) => MobileProfileVisibility::apply($profile, $request));
            }

            if (! empty($filters['q'])) {
                $term = '%'.trim($filters['q']).'%';
                $query->whereHas('profile', function ($inner) use ($term) {
                    $inner->where('full_name', 'like', $term)
                        ->orWhere('reg_id', 'like', $term)
                        ->orWhere('phone', 'like', $term)
                        ->orWhereHas('employments', fn ($employment) => $employment->where('profession', 'like', $term));
                });
            }

            $paginator = $query->latest()->paginate((int) ($filters['per_page'] ?? 10));
            $paginator->setCollection(
                $paginator->getCollection()
                    ->map(fn (UserInterest $interest) => $this->presentInterest($interest, 'sent', $me, $preference))
                    ->filter(fn (array $item) => $item['profile'] !== null)
                    ->values()
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'interests' => $paginator->items(),
                    'pagination' => $this->pagination($paginator),
                    'counts' => $this->counts($me, $user->id),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load suggested profiles right now.',
            ], 500);
        }
    }

    public function unreadCount(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $profile = $this->matchingProfile($request, $user);

            return response()->json([
                'success' => true,
                'data' => [
                    'unread_count' => UserInterest::where('profile_id', $profile->id)
                        ->whereRaw('LOWER(status) = ?', ['pending'])
                        ->count(),
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load your interest count right now.',
            ], 500);
        }
    }

    public function store(SendInterestRequest $request)
    {
        try {
            $user = $this->candidate($request);
            $me = $this->matchingProfile($request, $user);
            $preference = $me->exists ? $me->preference : $user->preference;
            $profile = Profile::where('status', 'active')->find($request->validated('to_profile_id'));

            if (! $profile) {
                return response()->json([
                    'success' => false,
                    'message' => 'This profile is no longer available.',
                ], 404);
            }
            abort_unless(MobileProfileVisibility::allows($profile, $request), 404, 'This profile is no longer available.');

            if ($profile->id === $me->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot send an interest to your own profile.',
                ], 422);
            }

            if ($this->profileGender($profile) === $this->profileGender($me)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Interests can only be sent to matching candidate profiles.',
                ], 422);
            }

            // Serialize requests by sender so concurrent clients cannot create duplicates.
            User::whereKey($user->id)->lockForUpdate()->first();
            $existing = UserInterest::where('user_id', $user->id)
                ->where('profile_id', $profile->id)
                ->first();

            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'This profile has already been sent.',
                ], 409);
            }

            $interest = UserInterest::create([
                'user_id' => $user->id,
                'profile_id' => $profile->id,
                'status' => 'pending',
            ]);

            $interest->load('profile');
            $senderName = $me->full_name ?: $user->name ?: 'A candidate';
            $senderPhoto = $me->photoPath('profile_photo');
            $this->notifyUser(
                $profile->user,
                'interest_received',
                'You received a new interest',
                $senderName.' has sent you an interest request.',
                [
                    'interest_id' => $interest->id,
                    'profile_id' => $me->id,
                    'actor_profile_id' => $me->id,
                    'actor_user_id' => $user->id,
                    'actor_name' => $senderName,
                    'actor_photo_url' => $senderPhoto ? $this->fileUrl($senderPhoto) : '',
                ]
            );

            return response()->json([
                'success' => true,
                'message' => 'Profile suggested successfully.',
                'data' => [
                    'interest' => $this->presentInterest($interest, 'sent', $me, $preference),
                ],
            ], 201);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to suggest this profile right now.',
            ], 500);
        }
    }

    private function pagination($paginator): array
    {
        return [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'from' => $paginator->firstItem() ?: 0,
            'to' => $paginator->lastItem() ?: 0,
        ];
    }

    public function respond(RespondInterestRequest $request, int $id)
    {
        try {
            $this->candidate($request);
            $me = $this->candidateProfile($request);
            $interest = UserInterest::with(['user.profile', 'profile'])
                ->where('id', $id)
                ->where('profile_id', $me?->id)
                ->lockForUpdate()
                ->first();

            if (! $interest) {
                return response()->json(['success' => false, 'message' => 'Interest not found.'], 404);
            }

            if ($request->is('api/v1/mobile/*')) {
                abort_unless(strtolower($interest->status) === 'pending', 409, 'This interest has already been answered.');
            }
            $status = $request->validated('status') === 'declined' ? 'rejected' : $request->validated('status');
            $interest->status = $status;
            $interest->save();
            $this->notifyUser(
                $interest->user,
                $status === 'accepted' ? 'interest_accepted' : 'interest_declined',
                $status === 'accepted' ? 'Your interest was accepted' : 'Your interest was declined',
                'Your sent interest has been '.($status === 'accepted' ? 'accepted.' : 'declined.'),
                ['interest_id' => $interest->id, 'profile_id' => $interest->profile_id]
            );

            return response()->json([
                'success' => true,
                'message' => $status === 'accepted' ? 'Interest accepted.' : 'Interest declined.',
                'data' => ['interest' => $interest->fresh()],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json(['success' => false, 'message' => 'Unable to update the interest right now.'], 500);
        }
    }

    private function applyStatus($query, ?string $status): void
    {
        if (! $status) {
            return;
        }
        $status = $status === 'declined' ? 'rejected' : $status;
        $query->whereRaw('LOWER(status) = ?', [strtolower($status)]);
    }

    private function interestRelations(string $direction): array
    {
        $base = $direction === 'received' ? 'user.profile' : 'profile';

        $relations = $direction === 'received'
            ? [$base, 'profile']
            : [$base];

        // Presenting a single public profile needs these relations; eager load
        // them for the whole page instead of one set of queries per card.
        foreach (['educations', 'employments', 'religionDetails', 'familyDetails'] as $relation) {
            $relations[] = $base.'.'.$relation;
        }

        // Public profile presentation reads the latest Melava registration's
        // candidate photos. Eager load one row per profile when available so a
        // page of interests does not issue a query per card.
        if (SchemaState::hasColumn('profile_melava_registrations', 'candidate_photos')) {
            $relations[$base.'.profileMelavaRegistrations'] = fn ($query) => $query->latest('id')->limit(1);
        }

        return $relations;
    }

    private function counts(Profile $me, ?int $userId = null): array
    {
        $received = UserInterest::where('profile_id', $me->id)
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'pending' THEN 1 ELSE 0 END) as pending")
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'accepted' THEN 1 ELSE 0 END) as accepted")
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'rejected' THEN 1 ELSE 0 END) as declined")
            ->first();

        $sent = UserInterest::where('user_id', $userId ?? $me->user_id)
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'pending' THEN 1 ELSE 0 END) as pending")
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'accepted' THEN 1 ELSE 0 END) as accepted")
            ->selectRaw("SUM(CASE WHEN LOWER(status) = 'rejected' THEN 1 ELSE 0 END) as declined")
            ->first();

        return [
            'received' => (int) ($received->total ?? 0),
            'received_pending' => (int) ($received->pending ?? 0),
            'received_accepted' => (int) ($received->accepted ?? 0),
            'received_declined' => (int) ($received->declined ?? 0),
            'sent' => (int) ($sent->total ?? 0),
            'sent_pending' => (int) ($sent->pending ?? 0),
            'sent_accepted' => (int) ($sent->accepted ?? 0),
            'sent_declined' => (int) ($sent->declined ?? 0),
        ];
    }
}
