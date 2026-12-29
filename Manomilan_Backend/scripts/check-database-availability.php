<?php

// Isolated functional checks: uses an in-memory SQLite database only.
require dirname(__DIR__).'/vendor/autoload.php';
$app = require dirname(__DIR__).'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Http\Middleware\DatabaseTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:']);
DB::purge('sqlite');
DB::statement('CREATE TABLE checks (id INTEGER)');
$middleware = new DatabaseTransaction;
$request = Request::create('/api/test', 'POST');
$check = function ($condition, $label) {
    if (! $condition) throw new RuntimeException($label.' FAILED');
    echo "PASS: $label\n";
};

$middleware->handle($request, function () {
    DB::insert('INSERT INTO checks VALUES (1)');
    return response()->json(['ok' => true]);
});
$check(DB::table('checks')->count() === 1, 'Successful writes commit');
$middleware->handle($request, function () {
    DB::insert('INSERT INTO checks VALUES (2)');
    return response()->json(['ok' => false], 422);
});
$check(DB::table('checks')->count() === 1, 'Validation failures roll back');
try {
    $middleware->handle($request, function () {
        DB::insert('INSERT INTO checks VALUES (3)');
        throw new RuntimeException('Expected test exception');
    });
} catch (RuntimeException $exception) {
    $check($exception->getMessage() === 'Expected test exception', 'Exceptions propagate');
}
$check(DB::table('checks')->count() === 1 && DB::transactionLevel() === 0, 'Exceptions roll back');

$key = 'database.connection-unavailable.'.hash('sha256', json_encode([
    'sqlite', config('database.connections.sqlite.host'),
    config('database.connections.sqlite.port'), ':memory:',
]));
$manager = DB::getFacadeRoot();
$handler = $app->make(Illuminate\Contracts\Debug\ExceptionHandler::class);
try {
    Cache::store('file')->forget($key);
    $exception = new PDOException('Simulated database offline');
    $exception->errorInfo = ['HY000', 2002, 'Simulated database offline'];
    $fake = Mockery::mock();
    $fake->shouldReceive('beginTransaction')->once()->andThrow($exception);
    DB::swap($fake);
    $reporter = Mockery::mock(Illuminate\Contracts\Debug\ExceptionHandler::class);
    $reporter->shouldReceive('report')->once()->with($exception);
    $app->instance(Illuminate\Contracts\Debug\ExceptionHandler::class, $reporter);
    $next = fn () => throw new RuntimeException('Must not run while offline');
    $first = $middleware->handle($request, $next);
    $second = $middleware->handle($request, $next);
    $check($first->getStatusCode() === 503 && $second->getStatusCode() === 503, 'Outages return 503 and skip repeated connection attempts');
    $check($first->headers->get('Retry-After') === '5', 'Outages include retry instructions');
    DB::swap($manager);
    Illuminate\Support\Carbon::setTestNow(now()->addSeconds(6));
    $recovered = $middleware->handle($request, fn () => response()->json(['ok' => true]));
    $check($recovered->getStatusCode() === 200, 'Healthy requests resume after the outage marker expires');
    Mockery::close();
} finally {
    Illuminate\Support\Carbon::setTestNow();
    DB::swap($manager);
    $app->instance(Illuminate\Contracts\Debug\ExceptionHandler::class, $handler);
    Cache::store('file')->forget($key);
}
