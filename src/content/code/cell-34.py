# Release date as text
date_text = songs["track_album_release_date"].astype(str).str.strip()
# How precise each date is: "year", "month" or "day"
songs["date_precision"] = np.select(
    [date_text.str.len() == 4, date_text.str.len() == 7],
    ["year", "month"],
    default="day",
)
# Fill missing parts with the middle of the period
date_fixed = date_text.copy()
date_fixed[songs["date_precision"] == "year"] = date_text + "-07-01"
date_fixed[songs["date_precision"] == "month"] = date_text + "-15"
# Real date, release year and song age
songs["release_date"] = pd.to_datetime(date_fixed, format="%Y-%m-%d")
songs["release_year"] = songs["release_date"].dt.year
songs["song_age_years"] = ((SNAPSHOT_DATE - songs["release_date"]).dt.days / 365.25).round(2)
print(songs["date_precision"].value_counts())
print("Release years from", songs["release_year"].min(), "to", songs["release_year"].max())
