interface ChessComPlayer {
  username: string;
  rating: number;
  result?: string;
  title?: string;
}

/** One game of the public Chess.com monthly archive. */
export interface ChessComGame {
  uuid: string;
  id: string;
  url: string;
  pgn: string;
  white: ChessComPlayer;
  black: ChessComPlayer;
  result: string;
  time_control: string;
  end_time: number;
  eco?: string;
  termination?: string;
}
