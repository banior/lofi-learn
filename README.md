# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/42e69345-152e-4807-866b-27f6d3de23fb

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/42e69345-152e-4807-866b-27f6d3de23fb) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/42e69345-152e-4807-866b-27f6d3de23fb) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

## Local admin account

Чтобы получить права администратора, зарегистрируйтесь через страницу `/auth`, указав:

- Email: `admin@admin.com`
- Password: `Admin123!`

Триггер `handle_new_user` выдаёт роли: если email совпадает с `admin@admin.com`, профиль автоматически получает роль `admin`. После регистрации можно сразу войти теми же данными и управлять темами/видео.

## Стартовые баллы

Каждый новый пользователь теперь начинает с **200 баллов** (значение задаётся в таблице `profiles`). При сбросе БД миграция `20251121150000_update_starting_points_and_admin.sql` выставляет минимум 200 баллов всем существующим профилям, если у них было меньше.
