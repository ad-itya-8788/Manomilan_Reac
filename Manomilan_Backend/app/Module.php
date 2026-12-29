<?php

namespace App;

use App\Models\ModulePermission;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Module extends Model
{
    protected $table = 'modules';

    protected $fillable = [
        'application_id',
        'module_name',
        'module_key',
        'description',
        'status',
        'route',
        'frontend_routes',
        'icon',
        'sort_order',
        'api_prefixes',
        'platform', 'module_group', 'parent_key', 'dependencies', 'available_permissions', 'registry_synced_at', 'deprecated_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => 'boolean',
            'sort_order' => 'integer',
            'api_prefixes' => 'array',
            'frontend_routes' => 'array',
            'dependencies' => 'array', 'available_permissions' => 'array', 'registry_synced_at' => 'datetime', 'deprecated_at' => 'datetime',
        ];
    }

    public function application()
    {
        return $this->belongsTo(Application::class, 'application_id');
    }

    public function tickets()
    {
        return $this->hasMany(Ticket::class, 'module_id');
    }

    public function permissions()
    {
        return $this->hasMany(ModulePermission::class, 'module_id');
    }

    public function isCandidatePortalModule(): bool
    {
        return collect($this->frontend_routes ?: [])
            ->contains(fn ($route) => is_string($route) && Str::startsWith($route, '/candidate'));
    }
}
