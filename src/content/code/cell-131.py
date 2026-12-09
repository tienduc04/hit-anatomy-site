import pandas as pd
import numpy as np
from sklearn.model_selection import GroupKFold, cross_validate
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
# 1. Load the clean dataset
songs = pd.read_csv("songs_clean.csv")
# 2. Filter to training set only (is_test == 0) for model validation
train_df = songs[songs["is_test"] == 0].copy()
# 3. Define the feature columns and target
audio_cols = [
    "danceability", "energy", "key", "loudness", "mode", "speechiness",
    "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms"
]
genre_cols = [c for c in train_df.columns if c.startswith("genre_")]
sub_cols = [c for c in train_df.columns if c.startswith("sub_")]
feature_cols = audio_cols + genre_cols + sub_cols + ["age_years"]
X_train = train_df[feature_cols]
y_train = train_df["hit60"]
groups = train_df["song_group"]
# 4. Set up preprocessing (scale continuous columns for Logistic Regression)
continuous_cols = [c for c in audio_cols if c not in ["key", "mode"]] + ["age_years"]
preprocessor = ColumnTransformer(
    transformers=[("num", StandardScaler(), continuous_cols)],
    remainder="passthrough"
)
# 5. Define the five classifiers
models = {
    "Baseline": DummyClassifier(strategy="prior"),
    "Logistic Regression": Pipeline([
        ("scaler", preprocessor),
        ("clf", LogisticRegression(max_iter=1000, random_state=42))
    ]),
    "Decision Tree": DecisionTreeClassifier(max_depth=8, min_samples_leaf=50, random_state=42),
    "Random Forest": RandomForestClassifier(n_estimators=200, max_depth=16, max_features=0.5, min_samples_leaf=5, random_state=42, n_jobs=-1),
    "XGBoost": XGBClassifier(n_estimators=300, learning_rate=0.05, max_depth=5, subsample=0.8, random_state=42, n_jobs=-1, eval_metric="logloss")
}
# 6. Run 5-fold GroupKFold cross-validation
gkf = GroupKFold(n_splits=5)
metrics = ["accuracy", "precision", "recall", "f1", "roc_auc"]
results_list = []
for name, clf in models.items():
    scores = cross_validate(
        clf, X_train, y_train,
        groups=groups,
        cv=gkf,
        scoring=metrics,
        n_jobs=-1
    )
    results_list.append({
        "Model": name,
        "CV Accuracy": scores["test_accuracy"].mean(),
        "CV Precision": scores["test_precision"].mean(),
        "CV Recall": scores["test_recall"].mean(),
        "CV F1": scores["test_f1"].mean(),
        "CV ROC-AUC": scores["test_roc_auc"].mean()
    })
# 7. Display the results
cv_summary = pd.DataFrame(results_list).round(4)
import IPython.display as display
display.display(cv_summary)
