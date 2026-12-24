<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class MobileRegistration
{
    public function handle(Request $request, Closure $next)
    {
        $request->validate([
            'terms_accepted' => ['required', 'accepted'],
            'gender' => ['required', 'in:bride,groom'],
            'birth_date' => ['required', 'date', 'before_or_equal:'.now()->subYears($request->input('gender') === 'groom' ? 21 : 18)->toDateString()],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);
        return $next($request);
    }
}
