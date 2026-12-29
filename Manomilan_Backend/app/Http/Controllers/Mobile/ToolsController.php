<?php

namespace App\Http\Controllers\Mobile;

use App\Http\Controllers\Candidate\CandidateController;
use App\Profile;
use App\Support\MobileProfileVisibility;
use App\UserInterest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ToolsController extends CandidateController
{
    public function capabilities()
    {
        $configuration = \App\Support\MobilePolicy::effective(null);
        return response()->json(['data' => [
            'otp' => false, 'push' => true, 'subscriptions' => false,
            'password_reset' => false, 'shortlists' => true,
            'terms_content' => $configuration['policy']['termsContent'] ?: null,
            'privacy_content' => $configuration['policy']['privacyContent'] ?: null,
            'terms_url' => null, 'privacy_url' => null,
            'support_email' => $configuration['theme']['email'] ?? null,
        ]]);
    }

    public function recent(Request $request)
    {
        $request->validate(['page' => 'nullable|integer|min:1']);
        $visits = DB::table('profile_visitors')->select('profile_id')->selectRaw('MAX(updated_at) as last_viewed')
            ->where('visitor_id', $request->user()->id)->groupBy('profile_id');
        $query = Profile::with(['educations', 'employments', 'familyDetails', 'religionDetails']);
        MobileProfileVisibility::apply($query, $request);
        $page = $query
            ->joinSub($visits, 'visits', fn ($join) => $join->on('profiles.id', '=', 'visits.profile_id'))
            ->where('profiles.status','active')->whereRaw("profiles.birth_date <= CASE WHEN LOWER(profiles.groomorbride) = 'groom' THEN ? ELSE ? END",[now()->subYears(21)->toDateString(),now()->subYears(18)->toDateString()])->orderByDesc('visits.last_viewed')->select('profiles.*')->paginate(12);

        return response()->json(['data' => ['matches' => $page->getCollection()->map(fn ($p) => $this->presentPublicProfile($p)), 'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage()]]]);
    }

    public function reorderPhotos(Request $request)
    {
        $data = $request->validate(['order' => 'required|array|max:4', 'order.*' => 'required|integer|min:0|max:3|distinct']);
        $profile = Profile::whereKey($request->user()->profile_id)->lockForUpdate()->firstOrFail();
        $photos = $this->normalizePathList($profile->getRawOriginal('additional_photos'));
        $sorted = $data['order'];
        sort($sorted);
        abort_unless($sorted === ($photos ? range(0, count($photos) - 1) : []), 422, 'The order must contain every current photo exactly once. Refresh and try again.');
        $profile->additional_photos = array_map(fn ($index) => $photos[$index], $data['order']);
        $profile->save();

        return response()->json(['success' => true]);
    }

    public function searches(Request $request)
    {
        return response()->json(['data' => DB::table('candidate_saved_searches')->where('user_id', $request->user()->id)->latest('id')->get()->map(function ($row) {
            return ['id' => $row->id, 'name' => $row->name, 'filters' => json_decode($row->filters, true)];
        })]);
    }

    public function saveSearch(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:80', 'filters' => 'required|array:q,age_min,age_max,city,religion,caste,education,profession,marital_status,sort,height_min,height_max,mother_tongue,country,state,verified,with_photo', 'filters.*' => 'nullable|string|max:255']);
        abort_if(DB::table('candidate_saved_searches')->where('user_id', $request->user()->id)->count() >= 30, 422, 'Remove an older saved search first.');
        DB::table('candidate_saved_searches')->insert(['user_id' => $request->user()->id, 'name' => $data['name'], 'filters' => json_encode($data['filters']), 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['success' => true], 201);
    }

    public function deleteSearch(Request $request, int $id)
    {
        DB::table('candidate_saved_searches')->where('user_id', $request->user()->id)->where('id', $id)->delete();

        return response()->noContent();
    }

    public function withdraw(Request $request, int $id)
    {
        $interest = UserInterest::where('user_id', $request->user()->id)->lockForUpdate()->findOrFail($id);
        abort_unless(strtolower($interest->status) === 'pending', 409, 'Only pending interests may be withdrawn.');
        $interest->delete();

        return response()->noContent();
    }

    public function interests(Request $request)
    {
        $data = $request->validate(['status' => 'required|in:accepted,pending,declined', 'page' => 'nullable|integer|min:1']);
        $user = $this->candidate($request);
        $me = $this->matchingProfile($request, $user);
        $query = UserInterest::with(['profile.educations', 'profile.employments', 'profile.familyDetails', 'profile.religionDetails', 'user.profile.educations', 'user.profile.employments', 'user.profile.familyDetails', 'user.profile.religionDetails'])
            ->where(function ($query) use ($user, $me, $request) {
                $query->where(function ($sent) use ($user, $request) {
                    $sent->where('user_id', $user->id);
                    if (MobileProfileVisibility::mode($request) !== 'both') {
                        $sent->whereHas('profile', fn ($profile) => MobileProfileVisibility::apply($profile, $request));
                    }
                });
                if ($me->exists) {
                    $query->orWhere(function ($received) use ($me, $request) {
                        $received->where('profile_id', $me->id);
                        if (MobileProfileVisibility::mode($request) !== 'both') {
                            $received->whereHas('user.profile', fn ($profile) => MobileProfileVisibility::apply($profile, $request));
                        }
                    });
                }
            })->whereRaw('LOWER(status) = ?', [$data['status'] === 'declined' ? 'rejected' : $data['status']]);
        $page = $query->latest()->paginate(12);

        return response()->json(['data' => ['interests' => $page->getCollection()->map(fn ($interest) => $this->presentInterest($interest, (int) $interest->user_id === (int) $user->id ? 'sent' : 'received', $me, $user->preference)), 'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage()]]]);
    }

    public function safety(Request $request)
    {
        $data = $request->validate(['type' => 'required|in:report,feedback,deletion', 'profile_id' => 'nullable|integer|exists:profiles,id', 'message' => 'required|string|min:5|max:3000', 'password' => 'required_if:type,deletion|string']);
        if ($data['type'] === 'deletion') {
            abort_unless(Hash::check($data['password'], $request->user()->password), 422, 'Incorrect password.');
        }
        $id = DB::table('candidate_safety_requests')->insertGetId(['user_id' => $request->user()->id, 'profile_id' => $data['profile_id'] ?? null, 'type' => $data['type'], 'message' => $data['message'], 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['data' => ['id' => $id, 'status' => 'pending'], 'message' => 'Request submitted for administrator review.'], 201);
    }
}
