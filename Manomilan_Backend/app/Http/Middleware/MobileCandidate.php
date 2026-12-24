<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class MobileCandidate
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless($request->user()?->portal() === 'candidate' && $request->user()?->role?->is_active, 403, 'An active candidate account is required.');
        if ($request->is('api/v1/mobile/profile') && in_array($request->method(), ['POST', 'PUT'], true)) {
            $gender = $request->input('gender', strtolower((string) $request->user()->profile?->groomorbride));
            $birthDate = $request->input('birth_date', $request->user()->profile?->birth_date);
            \Illuminate\Support\Facades\Validator::make(['gender' => $gender, 'birth_date' => $birthDate], [
                'gender' => ['required', 'in:groom,bride'],
                'birth_date' => ['required', 'date', 'before_or_equal:'.now()->subYears($gender === 'groom' ? 21 : 18)->toDateString()],
            ])->validate();
        }
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store');
        return $response;
    }
}
