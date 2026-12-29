<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use PDOException;
use Throwable;

class DatabaseTransaction
{
    public function handle(Request $request, Closure $next)
    {
        // A stopped database must not make every queued request wait for another
        // connection timeout (especially on Windows' single-worker PHP server).
        $connection = config('database.default');
        $cacheKey = 'database.connection-unavailable.'.hash('sha256', json_encode([
            $connection, config("database.connections.$connection.host"),
            config("database.connections.$connection.port"),
            config("database.connections.$connection.database"),
        ]));
        $availabilityCache = Cache::store('file');
        $unavailable = fn () => response()->json([
            'success' => false,
            'message' => 'The database is temporarily unavailable. Please try again shortly.',
        ], 503)->header('Retry-After', '5')->header('Cache-Control', 'no-store');

        if ($availabilityCache->has($cacheKey)) return $unavailable();

        // On Windows, PDO may ignore the configured timeout for a refused local
        // MySQL port. A bounded local probe prevents that wait from blocking all
        // other requests handled by `artisan serve`. Never probe remote servers.
        $settings = config("database.connections.$connection", []);
        if (app()->environment('local')
            && in_array($settings['driver'] ?? '', ['mysql', 'mariadb'], true)
            && in_array($settings['host'] ?? '', ['127.0.0.1', 'localhost', '::1'], true)
            && empty($settings['unix_socket'])
            && ! $availabilityCache->has($cacheKey.'.reachable')) {
            $host = ($settings['host'] ?? '') === '::1' ? '[::1]' : $settings['host'];
            $port = (int) ($settings['port'] ?? 3306);
            $socket = @stream_socket_client("tcp://$host:$port", $errno, $error, 0.2);
            if ($socket === false) {
                $availabilityCache->put($cacheKey, true, 5);
                return $unavailable();
            }
            fclose($socket);
            $availabilityCache->put($cacheKey.'.reachable', true, 5);
        }

        try {
            DB::beginTransaction();
        } catch (PDOException $exception) {
            // Only connection outages are throttled; SQL/validation errors retain
            // their existing handling. Retry automatically after five seconds.
            if (! in_array((int) ($exception->errorInfo[1] ?? 0), [2002, 2003, 2006], true)) {
                throw $exception;
            }
            $availabilityCache->put($cacheKey, true, 5);
            report($exception);
            return $unavailable();
        }

        try {
            $response = $next($request);

            if ($response->getStatusCode() >= 400) {
                DB::rollBack();
            } else {
                DB::commit();
            }

            return $response;
        } catch (Throwable $exception) {
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            throw $exception;
        }
    }
}
