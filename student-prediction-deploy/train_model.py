import pandas as pd
import joblib
import os
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, r2_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "students.csv")
MODEL_PATH = os.path.join(BASE_DIR, "student_model.joblib")

FEATURES = [
    "attendance",
    "study_hours",
    "previous_score",
    "assignment_score",
    "sleep_hours",
]
TARGET = "final_score"

def main():
    data = pd.read_csv(DATA_PATH)
    X = data[FEATURES]
    y = data[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    model = RandomForestRegressor(
        n_estimators=200,
        random_state=42,
        min_samples_leaf=2
    )
    model.fit(X_train, y_train)

    predictions = model.predict(X_test)
    print(f"Mean Absolute Error: {mean_absolute_error(y_test, predictions):.2f}")
    print(f"R2 score: {r2_score(y_test, predictions):.3f}")

    joblib.dump(model, MODEL_PATH)
    print(f"Model saved as {MODEL_PATH}")

if __name__ == "__main__":
    main()
