<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Pipeline\Pipeline;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Contracts\Encryption\DecryptException;

class FormAudience
{
    public function handle(Request $request, Closure $next)
    {
        if ($request->hasHeader('Authorization')) {
            return app(Pipeline::class)->send($request)
                ->through([AuthenticateApiToken::class, MobileCandidate::class])->then($next);
        }
        abort_unless($request->header('X-Form-Client') === 'website', 401);
        try {
            $id = Crypt::decryptString((string) $request->cookie('mm_forms'));
        } catch (DecryptException $error) {
            abort_unless($request->isMethod('get'), 409, 'Reload the form before submitting.');
            $id = bin2hex(random_bytes(32));
        }
        $request->attributes->set('guestKey', hash('sha256', $id));
        $response = $next($request);
        if ($request->isMethod('get')) {
            $response->headers->setCookie(cookie('mm_forms', Crypt::encryptString($id), 525600, '/', null, $request->isSecure(), true, false, 'lax'));
        }
        return $response;
    }
}
