<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CandidateNotification extends Model
{
    protected $table = 'candidate_notifications';

    protected $fillable = [
        'user_id',
        'type',
        'title',
        'message',
        'data',
        'read_at', 'event_key', 'delivery', 'dismissed_at',
    ];

    protected $casts = [
        'data' => 'array',
        'read_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::addGlobalScope('visible', function ($query) {
            if (\App\Support\SchemaState::hasColumn('candidate_notifications','dismissed_at')) $query->whereNull('dismissed_at');
        });
        static::creating(function ($notice) {
            if (!\App\Support\SchemaState::hasColumn('candidate_notifications','event_key')) return;
            if (isset(\App\Support\MemberAlerts::TYPES[$notice->type])) {
                $notice->delivery = 'pending';
                if (isset($notice->data['interest_id'])) $notice->event_key = $notice->type.':'.$notice->data['interest_id'];
            }
        });
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public static function pushTo(User $user, string $type, string $title, string $message = '', array $data = []): ?self
    {
        try {
            return self::create([
                'user_id' => $user->id,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'data' => $data ?: null,
            ]);
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }
}
