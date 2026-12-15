<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->string('type', 20);
            $table->string('first_name', 100)->nullable();
            $table->string('last_name', 100)->nullable();
            $table->string('business_name')->nullable();
            $table->string('email')->nullable();
            $table->string('phone', 50)->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();

            // Composite key is required by the tenant-consistent address FK.
            $table->unique(['company_id', 'id']);
            $table->index(['company_id', 'archived_at']);
            $table->index(['company_id', 'type']);
        });

        DB::statement("
            ALTER TABLE customers ADD CONSTRAINT customers_type_check
            CHECK (type IN ('individual', 'business'))
        ");

        DB::statement("
            ALTER TABLE customers ADD CONSTRAINT customers_identity_check
            CHECK (
                (type = 'individual' AND first_name IS NOT NULL AND btrim(first_name) <> ''
                    AND last_name IS NOT NULL AND btrim(last_name) <> '' AND business_name IS NULL)
                OR
                (type = 'business' AND business_name IS NOT NULL AND btrim(business_name) <> '')
            )
        ");

        Schema::create('customer_addresses', function (Blueprint $table): void {
            $table->id();
            $table->ulid('public_id')->unique();
            $table->foreignId('company_id')->constrained('companies')->restrictOnDelete();
            $table->foreignId('customer_id');
            $table->string('label', 100)->nullable();
            $table->string('street');
            $table->string('house_number', 20)->nullable();
            $table->string('postal_code', 20);
            $table->string('city');
            $table->char('country_code', 2)->default('DE');
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();

            $table->foreign(['company_id', 'customer_id'], 'customer_addresses_customer_tenant_fk')
                ->references(['company_id', 'id'])
                ->on('customers')
                ->restrictOnDelete();
            $table->index(['company_id', 'customer_id', 'archived_at'], 'customer_addresses_tenant_customer_status_index');
        });

        DB::statement("
            ALTER TABLE customer_addresses ADD CONSTRAINT customer_addresses_country_code_check
            CHECK (country_code ~ '^[A-Z]{2}$')
        ");
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_addresses');
        Schema::dropIfExists('customers');
    }
};
