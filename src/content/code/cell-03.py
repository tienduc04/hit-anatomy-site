# Download the dataset directly from Kaggle ("30000 Spotify Songs")
path = kagglehub.dataset_download("joebeachcapital/30000-spotify-songs")
print("Files downloaded:", os.listdir(path))
# Load the raw data
df = pd.read_csv(os.path.join(path, "spotify_songs.csv"))
# Number of rows and columns, and the first rows
print("Rows and columns:", df.shape)
