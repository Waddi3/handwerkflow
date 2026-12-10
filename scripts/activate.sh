#!/usr/bin/env bash

# Activate the HandwerkFlow local development environment.

if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    echo "Usage: source scripts/activate.sh"
    exit 1
fi

if [[ ! -x /usr/bin/php8.5 ]]; then
    echo "Error: PHP 8.5 is not installed."
    return 1
fi

export HANDWERKFLOW_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

mkdir -p "$HOME/.local/handwerkflow/bin"

ln -sfn /usr/bin/php8.5 "$HOME/.local/handwerkflow/bin/php"

case ":$PATH:" in
    *":$HOME/.local/handwerkflow/bin:"*) ;;
    *) export PATH="$HOME/.local/handwerkflow/bin:$PATH" ;;
esac

export COMPOSER_HOME="$HOME/.config/composer-handwerkflow"

hash -r

echo "HandwerkFlow development environment activated."
echo "Project: $HANDWERKFLOW_ROOT"

php -v | head -n 1
composer --version
