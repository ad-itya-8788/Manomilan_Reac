<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    /**
     * Per-instance memo for module permission checks. The API permission
     * middleware checks the same module/permission pair more than once per
     * request; without this each check issues an EXISTS query.
     *
     * @var array<string, bool>
     */
    private array $modulePermissionCache = [];

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'username',
        'birth_date',
        'gender',
        'password',
        'status',
        'user_type',
        'role_id',
        'profile_id',
        'is_password_changed',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_password_changed' => 'boolean',
            'web_access' => 'boolean', 'app_access' => 'boolean', 'blocked_at' => 'datetime', 'last_login_at' => 'datetime',
        ];
    }

    public function profile()
    {
        return $this->belongsTo(\App\Profile::class, 'profile_id');
    }

    public function role()
    {
        return $this->belongsTo(\App\Role::class, 'role_id');
    }

    public function hasModulePermission(string $moduleKey, string $permission, ?string $platform = null): bool
    {
        $platform ??= \App\Support\AccessControl::platform(); $cacheKey = $platform.'|'.$moduleKey.'|'.$permission;
        if (array_key_exists($cacheKey, $this->modulePermissionCache)) {
            return $this->modulePermissionCache[$cacheKey];
        }

        return $this->modulePermissionCache[$cacheKey] = \App\Support\AccessControl::allows($this, $moduleKey, $permission, $platform);
    }

    public function clearModulePermissionCache(): void { $this->modulePermissionCache = []; }

    public function additionalRoles() { return $this->belongsToMany(\App\Role::class, 'user_roles')->withTimestamps(); }

    public function isSuperAdmin(): bool
    {
        return $this->role?->is_active === true
            && preg_replace('/[^a-z]/', '', strtolower((string) $this->role?->name)) === 'superadmin'
            && (string) $this->role?->user_type === '00';
    }

    public function portal(): string
    {
        if ($this->role) {
            return ($this->role->candidate_portal || strtolower(trim((string) $this->role->name)) === 'candidate')
                ? 'candidate'
                : 'admin';
        }

        return (string) $this->user_type === '21'
            ? 'candidate'
            : 'admin';
    }

    public function preference()
    {
        return $this->hasOne(\App\Preference::class, 'user_id');
    }

    public function interests()
    {
        return $this->hasMany(\App\UserInterest::class, 'user_id');
    }

    public function receivedInterests()
    {
        return $this->hasMany(\App\UserInterest::class, 'profile_id');
    }

    public function isAdmin(): bool
    {
        return $this->portal() === 'admin';
    }
}
