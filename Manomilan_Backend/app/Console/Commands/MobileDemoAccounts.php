<?php

namespace App\Console\Commands;

use App\Http\Controllers\Api\Auth\LoginController;
use App\Models\User;
use App\Role;
use App\Services\CandidateProfileService;
use App\Support\ApiToken;
use Illuminate\Console\Command;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class MobileDemoAccounts extends Command
{
    protected $signature = 'mobile:demo-accounts {--create : Create two new demo accounts and verify their candidate logins}';
    protected $description = 'Inspect or create dedicated Bride and Groom development logins without changing existing users';

    public function handle(CandidateProfileService $profiles): int
    {
        $role = Role::where('user_type', '21')->first();
        $this->table(['Environment', 'Candidate role', 'Role active'], [[app()->environment(), $role?->name ?? 'missing', $role?->is_active ? 'yes' : 'no']]);
        if (! $this->option('create')) return self::SUCCESS;
        if (app()->environment('production')) {
            $this->error('Demo account creation is disabled in production.');
            return self::FAILURE;
        }
        if (! $role || ! $role->is_active || strtolower($role->name) !== 'candidate') {
            $this->error('An active Candidate role is required. No roles or accounts have been changed.');
            return self::FAILURE;
        }

        $rows = DB::transaction(function () use ($role, $profiles) {
            $rows = [];
            foreach (['bride' => '9900000001', 'groom' => '9900000002'] as $gender => $username) {
                $email = $gender.'.demo@manomilan.local';
                if (User::where('email', $email)->orWhere('username', $username)->exists()) {
                    throw new RuntimeException('Demo identifier already exists; refusing to change its password or owner.');
                }
                $password = ucfirst($gender).'@'.Str::random(10);
                $user = User::create([
                    'name' => 'Demo '.ucfirst($gender), 'email' => $email, 'username' => $username,
                    'password' => $password, 'birth_date' => '1998-06-15', 'gender' => $gender,
                    'user_type' => '21', 'role_id' => $role->id, 'status' => 'active', 'is_password_changed' => true,
                ]);
                foreach (['user_side_profile', 'matchmaking_suggestions'] as $module) {
                    if (! $user->hasModulePermission($module, 'view')) throw new RuntimeException('Candidate role lacks '.$module.' view access. No accounts were created.');
                }
                $profile = $profiles->create($user, ['full_name' => $user->name, 'gender' => $gender, 'birth_date' => $user->birth_date, 'email' => $email]);
                $user->profile_id = $profile->id;
                $user->save();
                $profiles->update($profile, ['about' => 'Development demo account for testing Aaryans Manomilan.', 'country' => 'India', 'state' => 'Maharashtra', 'city' => 'Pune']);
                $request = Request::create('/api/v1/mobile/login', 'POST', ['username' => $username, 'password' => $password]);
                $response = app(LoginController::class)->login($request);
                $payload = $response->getData(true);
                if ($response->status() !== 200 || ($payload['user']['portal'] ?? null) !== 'candidate') {
                    throw new RuntimeException('Candidate login verification failed. Account creation rolled back.');
                }
                ApiToken::revoke($payload['token'], $user->id);
                $rows[] = [ucfirst($gender), $username, $email, $password, $profile->id, 'verified'];
            }
            return $rows;
        });
        $this->table(['Type', 'Login ID', 'Email login', 'Password (shown once)', 'Profile ID', 'Login'], $rows);
        return self::SUCCESS;
    }
}
