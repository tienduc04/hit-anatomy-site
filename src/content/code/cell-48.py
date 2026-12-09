# Average popularity by song age group (shows the U-shape that correlation misses)
age_group = pd.cut(songs["song_age_years"],
                   bins=[-0.01, 1, 2, 3, 5, 10, 20, 30, 70],
                   labels=["0-1", "1-2", "2-3", "3-5", "5-10", "10-20", "20-30", "30+"])
print(songs.groupby(age_group, observed=True)["track_popularity"].agg(["mean", "count"]).round(1))
