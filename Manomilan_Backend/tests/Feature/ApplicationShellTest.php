<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\TestCase;
use Inertia\Inertia;

class ApplicationShellTest extends TestCase
{
    public function test_help_and_support_routes_are_gone(): void
    {
        foreach (['/help', '/admin/chat', '/candidate/chat', '/api/chat/faqs', '/api/admin/chat/unread-count'] as $path) {
            $this->get($path)->assertNotFound();
        }
    }

    public function test_direct_page_and_inertia_navigation_use_the_same_shell(): void
    {
        if (! is_file(public_path('build/manifest.json'))) {
            $this->markTestSkipped('Run npm run build from Manomilan_Backend first.');
        }

        $this->get('/admin/software-tickets/123/edit')
            ->assertOk()
            ->assertSee('data-page=', false)
            ->assertSee('/build/assets/', false);

        $this->get('/aboutus', ['X-Inertia' => 'true', 'X-Inertia-Version' => Inertia::getVersion()])
            ->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'Manomilan')
            ->assertJsonPath('url', '/aboutus');
    }

    public function test_api_and_missing_assets_do_not_fall_back_to_the_shell(): void
    {
        $this->getJson('/api/does-not-exist')->assertNotFound();
        $this->getJson('/api/auth/status')->assertUnauthorized();
        $this->get('/build/assets/missing.js')->assertNotFound();
        $this->get('/storage/missing.jpg')->assertNotFound();
        $this->get('/website/missing.png')->assertNotFound();
    }
}
