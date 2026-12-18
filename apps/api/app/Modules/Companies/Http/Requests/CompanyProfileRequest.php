<?php

declare(strict_types=1);

namespace App\Modules\Companies\Http\Requests;

use App\Models\User;
use App\Modules\Companies\Support\CompanyAccess;
use App\Modules\Companies\Support\CompanyProfileInput;
use Illuminate\Foundation\Http\FormRequest;

class CompanyProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        CompanyAccess::platformAdministrator($this);

        return true;
    }

    protected function prepareForValidation(): void
    {
        foreach (['email', 'initial_admin_email'] as $field) {
            $value = $this->input($field);

            if (is_string($value)) {
                $this->merge([$field => User::normalizeEmail($value)]);
            }
        }

        $country = $this->input('country_code', 'DE');

        if (is_string($country)) {
            $this->merge(['country_code' => strtoupper($country)]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $rules = CompanyProfileInput::rules();

        if ($this->isMethod('POST')) {
            $rules['slug'] = [
                'required', 'string', 'max:100',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                'unique:companies,slug',
            ];
            $rules['initial_admin_email'] = ['required', 'string', 'email', 'max:255'];
        } else {
            $rules['slug'] = ['prohibited'];
            $rules['initial_admin_email'] = ['prohibited'];
        }

        return $rules;
    }
}
