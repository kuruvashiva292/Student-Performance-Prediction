# Student Prediction Project

A Flask web app that estimates a student's final score (0-100) with a Random Forest model.
`students.csv` is synthetic demo data, so predictions are not evidence about real students.

## Deploy (Supabase + Render)

1. **Supabase:** create a project, open **SQL Editor**, and run `supabase_setup.sql`.
2. Copy the **Project URL** and a **secret key** (`sb_secret_...`, under Project Settings > API Keys).
3. **GitHub:** push these files to a repository, with `app.py` at the top level.
4. **Render:** New > Blueprint, pick the repository, and enter `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
5. Open the Render link, create an account, log in and make a prediction.

Never put the secret key in the code, the frontend or GitHub.

## Run on your computer

```bash
pip install -r requirements.txt
python train_model.py
python app.py
```

Open `http://127.0.0.1:5000`. Without the Supabase variables, accounts are saved in `users.json`.

## API
- `GET /health`
- `POST /api/signup`, `POST /api/login`, `POST /api/logout`
- `POST /predict` (login required)

| Field | Range |
|---|---|
| attendance, previous_score, assignment_score | 0-100 |
| study_hours, sleep_hours (per day) | 0-24 |
