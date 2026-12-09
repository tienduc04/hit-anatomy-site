# 1. Genre and subgenre dummies: 1 if the song appears in at least one playlist of that genre
genre_dummies = (
    pd.get_dummies(df[["track_id", "playlist_genre"]], columns=["playlist_genre"], prefix="genre", dtype=int)
      .groupby("track_id").max()
)
subgenre_dummies = (
    pd.get_dummies(df[["track_id", "playlist_subgenre"]], columns=["playlist_subgenre"], prefix="subgenre", dtype=int)
      .groupby("track_id").max()
)
# 2. Main genre = the genre the song appears in most often
main_genre = (
    df.groupby("track_id")["playlist_genre"]
      .agg(lambda g: g.value_counts().index[0])
      .rename("main_genre")
)
# 3. Keep one row per song with its song information
song_columns = [
    "track_id", "track_name", "track_artist", "track_popularity",
    "track_album_name", "track_album_release_date",
    "danceability", "energy", "key", "loudness", "mode", "speechiness",
    "acousticness", "instrumentalness", "liveness", "valence", "tempo", "duration_ms",
]
songs = df[song_columns].drop_duplicates(subset="track_id").set_index("track_id")
# 4. Add playlist count, main genre and dummies to each song
songs = (
    songs.join(playlist_count)
         .join(main_genre)
         .join(genre_dummies)
         .join(subgenre_dummies)
         .reset_index()
)
print("Rows before:", len(df), "-> songs after:", len(songs))
print("Number of columns now:", songs.shape[1])
