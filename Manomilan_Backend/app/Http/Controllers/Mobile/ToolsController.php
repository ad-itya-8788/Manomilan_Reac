<?php

namespace App\Http\Controllers\Mobile;

use App\Http\Controllers\Candidate\CandidateController;
use App\Profile;
use App\UserInterest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ToolsController extends CandidateController
{
    public function capabilities()
    {
        return response()->json(['data' => [
            'chat' => false, 'otp' => false, 'push' => false, 'subscriptions' => false,
            'password_reset' => false, 'shortlists' => true,
            'terms_url' => config('mobile.terms_url'), 'privacy_url' => config('mobile.privacy_url'),
            'support_email' => config('mobile.support_email'),
        ]]);
    }

    public function shortlists(Request $request)
    {
        $request->validate(['page' => 'nullable|integer|min:1']);
        $ids = DB::table('candidate_shortlists')->where('user_id', $request->user()->id)->pluck('profile_id');
        $page = Profile::with(['educations', 'employments', 'familyDetails', 'religionDetails'])
            ->where('status', 'active')->whereIn('id', $ids)->orderByDesc('id')->paginate(12);
        return response()->json(['data' => ['matches' => $page->getCollection()->map(fn ($p) => $this->presentPublicProfile($p)), 'pagination' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage()]]]);
    }

    public function saveShortlist(Request $request, int $id)
    {
        abort_if((int) $request->user()->profile_id === $id, 422, 'Choose another profile.');
        Profile::where('status', 'active')->findOrFail($id);
        DB::table('candidate_shortlists')->insertOrIgnore(['user_id' => $request->user()->id, 'profile_id' => $id, 'created_at' => now()]);
        return response()->json(['success' => true]);
    }

    public function removeShortlist(Request $request, int $id)
    {
        DB::table('candidate_shortlists')->where('user_id', $request->user()->id)->where('profile_id', $id)->delete();
        return response()->noContent();
    }

    public function searches(Request $request)
    {
        return response()->json(['data' => DB::table('candidate_saved_searches')->where('user_id', $request->user()->id)->latest('id')->get()->map(function ($row) {
            return ['id' => $row->id, 'name' => $row->name, 'filters' => json_decode($row->filters, true)];
        })]);
    }

    public function saveSearch(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:80', 'filters' => 'required|array:q,age_min,age_max,city,religion,caste,education,profession,marital_status,sort', 'filters.*' => 'nullable|string|max:255']);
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
