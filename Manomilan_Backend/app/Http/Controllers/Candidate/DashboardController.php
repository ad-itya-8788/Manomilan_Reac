<?php

namespace App\Http\Controllers\Candidate;

use App\Models\CandidateNotification;
use App\Profile;
use App\ProfileVisitor;
use App\Support\MobileProfileVisibility;
use App\UserInterest;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Throwable;

class DashboardController extends CandidateController
{
    public function index(Request $request)
    {
        try {
            $user = $this->candidate($request);
            $profile = $user->profile()->with('preference')->first();
            $report = $profile?->completionReport();

            $stats = [
                'profile_completion' => $profile ? (int) $profile->profile_completion : 0,
                'profile_views' => 0,
                'matches_available' => 0,
                'interests_sent' => 0,
            ];

            $missing = ['Create profile'];

            if ($profile) {
                $stats['profile_views'] = ProfileVisitor::where('profile_id', $profile->id)
                    ->distinct('visitor_id')
                    ->count('visitor_id');
                $matches = Profile::query()
                    ->where('groomorbride', $this->profileGender($profile) === 'groom' ? 'Bride' : 'Groom')
                    ->where('status', 'active')
                    ->where('id', '!=', $profile->id);
                MobileProfileVisibility::apply($matches, $request);
                $stats['matches_available'] = $matches->count();
                $stats['interests_sent'] = UserInterest::where('user_id', $user->id)->count();

                $missing = collect($report['sections'])
                    ->reject(fn ($section) => $section['complete'])
                    ->keys()->map(fn ($id) => ucfirst(str_replace('-', ' ', $id)))->all();
            }

            $recentNotifications = app(NotificationController::class)->inbox($user->id)
                ->latest()
                ->limit(5)
                ->get(['id', 'type', 'title', 'message', 'read_at', 'created_at'])
                ->map(fn (CandidateNotification $notification) => [
                    'id' => $notification->id,
                    'type' => $notification->type,
                    'title' => $notification->title,
                    'message' => request()->is('api/v1/mobile/*') && str_starts_with($notification->type,'interest_') ? $notification->title : $notification->message,
                    'read' => $notification->read_at !== null,
                    'created_at' => optional($notification->created_at)->toIso8601String(),
                ]);

            return response()->json([
                'success' => true,
                'data' => [
                    'user' => $this->presentUser($user),
                    'profile' => $profile ? $this->presentDashboardProfile($profile) : null,
                    'stats' => $stats,
                    'completion' => [
                        'percentage' => $profile ? (int) $profile->profile_completion : 0,
                        'missing' => $missing,
                    ],
                    'recent_notifications' => $recentNotifications,
                ],
            ]);
        } catch (Throwable $e) {
            $this->rethrowClientError($e);
            report($e);

            return response()->json([
                'success' => false,
                'message' => 'Unable to load your dashboard right now.',
            ], 500);
        }
    }

    private function presentDashboardProfile(Profile $profile): array
    {
        return [
            'id' => $profile->id,
            'registration_number' => $profile->registration_number ?: $profile->reg_id,
            'profile_id' => $profile->profile_id ?: $profile->reg_id,
            'full_name' => $profile->full_name,
            'gender' => $this->profileGender($profile),
            'age' => $profile->birth_date ? Carbon::parse($profile->birth_date)->age : null,
            'photo_url' => $this->fileUrl(
                $profile->photoPath('profile_photo')
            ),
            'city' => $this->profileCity($profile),
            'profile_completion' => (int) $profile->profile_completion,
            'has_documents' => collect(self::documentKeys())
                ->contains(fn (string $key) => filled($profile->{$key} ?? null)),
            'details' => [
                'education' => $profile->education,
                'profession' => $profile->profession,
            ],
            'preference' => $this->presentPreference($profile->preference),
        ];
    }
}
