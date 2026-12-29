<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class MobileCandidate
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless($request->user()?->portal() === 'candidate' && $request->user()?->role?->is_active, 403, 'An active candidate account is required.');
        $subject = explode('/', (string) $request->segment(4))[0];
        $module = in_array($subject, ['matches', 'interests', 'shortlists', 'saved-searches', 'recently-viewed'], true)
            ? 'matchmaking_suggestions' : 'user_side_profile';
        $permission = match ($request->method()) {
            'POST' => $request->is('*/respond', '*/read', '*/read-all') ? 'edit' : 'create',
            'PUT', 'PATCH' => 'edit',
            'DELETE' => in_array($request->route()->uri(), [
                'api/v1/mobile/matches/{id}/like',
                'api/v1/mobile/shortlists/{id}',
                'api/v1/mobile/interests/{id}',
            ], true) ? \App\Support\MobilePolicy::undoPermission($request->user()) : 'delete',
            default => 'view',
        };
        abort_unless($request->user()->hasModulePermission($module, $permission), 403, 'Your role does not permit this action.');
        if ($request->is('api/v1/mobile/profile') && in_array($request->method(), ['POST', 'PUT'], true)) {
            $gender = $request->input('gender', strtolower((string) $request->user()->profile?->groomorbride));
            $birthDate = $request->input('birth_date', $request->user()->profile?->birth_date);
            Validator::make(['gender' => $gender, 'birth_date' => $birthDate] + $request->only('full_name'), [
                'full_name' => ['sometimes', 'required', 'string', 'max:255', 'regex:/\p{L}/u'],
                'gender' => ['required', 'in:groom,bride'],
                'birth_date' => ['required', 'date', 'before_or_equal:'.now()->subYears($gender === 'groom' ? 21 : 18)->toDateString()],
            ])->validate();
        }
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
