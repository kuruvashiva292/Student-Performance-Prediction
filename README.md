# Student Prediction Project (StudentInsight)

A web app that estimates a student's final score (0–100) from attendance, study habits, past marks and sleep. It uses a Random Forest model served by Flask.

## Features

- Sign up, log in and log out, with hashed passwords
- Score prediction with a performance level and study suggestions
- Dashboard with prediction history and charts
- Accounts stored in Supabase when deployed

## Tech stack

| Part | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript, Bootstrap, Chart.js |
| Backend | Python, Flask, Gunicorn |
| Model | scikit-learn `RandomForestRegressor` |
| Database | Supabase (Postgres) |
| Hosting | Render |

## Project structure

```
app.py               Flask server: pages, accounts, predictions
train_model.py       Trains the model and saves student_model.joblib
students.csv         300 rows of demo training data
requirements.txt     Python packages
render.yaml          Render deployment settings
supabase_setup.sql   Creates the accounts table
.python-version      Python version used by Render
frontend/            Web pages, CSS and JavaScript
```

## Run on your computer

1. Create and activate a virtual environment:

   ```bash
   python -m venv .venv
   .venv\Scripts\activate        # Windows
   source .venv/bin/activate     # macOS / Linux
   ```

2. Install, train and start:

   ```bash
   pip install -r requirements.txt
   python train_model.py
   python app.py
   ```

3. Open `http://127.0.0.1:5000`.

Without the Supabase variables, accounts are saved in a local `users.json` file.

## Deploy with Supabase and Render

1. In Supabase, create a project, open **SQL Editor** and run `supabase_setup.sql`.
2. Copy the **Project URL** and a **secret key** (`sb_secret_...`, under Project Settings → API Keys).
3. Push this folder to a GitHub repository, with `app.py` at the top level.
4. In Render, choose **New → Blueprint** and select the repository.
5. Enter `SUPABASE_URL` and `SUPABASE_SECRET_KEY` when asked.
6. Open your Render link, create an account and make a prediction.

## Environment variables

| Name | Purpose |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SECRET_KEY` | Server-only key. Never put it in the frontend or GitHub |
| `SECRET_KEY` | Signs login cookies. Render generates it |
| `FLASK_DEBUG` | Set to `1` for debugging on your own computer only |

Render sets `RENDER=true` itself, which turns on secure cookies and requires the first three variables. On another host, set it yourself.

## API

| Method and path | Purpose | Login needed |
|---|---|---|
| `GET /health` | Server and model status | No |
| `POST /api/signup` | Create an account (`name`, `email`, `password`) | No |
| `POST /api/login` | Log in (`email`, `password`, `remember`) | No |
| `POST /api/logout` | Log out | No |
| `POST /predict` | Predict a score | Yes |

Passwords need at least 8 characters, with a letter and a number.

### Prediction input

| Field | Meaning | Range |
|---|---|---|
| `attendance` | Attendance percentage | 0–100 |
| `study_hours` | Study hours per day | 0–24 |
| `previous_score` | Previous exam score | 0–100 |
| `assignment_score` | Assignment average | 0–100 |
| `sleep_hours` | Sleep hours per day | 0–24 |

Example response:

```json
{
  "predicted_score": 75.76,
  "performance_level": "High",
  "note": "This is an estimate, not a guaranteed result."
}
```

Levels: **High** (75 or more), **Average** (50 to below 75), **Needs Improvement** (below 50).

## Model

The model uses 200 trees, with 80% of the data for training and 20% for testing. In a test run, the mean absolute error was 6.66 marks and R² was 0.691.

## Limitations

- `students.csv` is synthetic, so the results don't show how accurate the model is for real students.
- Prediction history is stored in the browser, not in Supabase.
- There is no password reset or limit on repeated login attempts.
- Predictions should not be the only basis for any decision about a student.

## Troubleshooting

| Problem | What to check |
|---|---|
| First visit is very slow | A free Render service sleeps when idle. Wait about a minute |
| "The database is unavailable" | Check both Supabase values, that the SQL was run and that the project isn't paused |
| App stops at startup on Render | Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SECRET_KEY` |
| Old account doesn't work | Local accounts aren't moved to Supabase. Sign up again |
