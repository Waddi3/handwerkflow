<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('demo_visits', function (Blueprint $table): void {
            $table->string('digest', 64)->primary();
            $table->foreignId('company_id')->unique()->constrained('companies')->restrictOnDelete();
            $table->timestamp('expires_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('demo_visits');
    }
};
