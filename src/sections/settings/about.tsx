import { Box, Link, Typography } from "@mui/material";
import { SettingsCard, SETTINGS_PAD } from "./parts";
import packageJson from "../../../package.json";

const Line = ({ children }: { children: React.ReactNode }) => (
  <Typography
    sx={{
      fontSize: "var(--text-sm)",
      lineHeight: 1.6,
      color: "var(--color-ink-2)",
      mb: 1,
    }}
  >
    {children}
  </Typography>
);

const Ext = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) => (
  <Link href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </Link>
);

export default function AboutSettings() {
  return (
    <SettingsCard
      id="about"
      collapsible
      icon="info"
      title="About"
      description={`Open Chess version ${packageJson.version}. A private, ad-free chess trainer under the MIT licence.`}
    >
      <Box sx={{ maxWidth: 680, px: SETTINGS_PAD, py: "var(--space-xs)" }}>
        <Line>
          Open Chess is a private, ad-free chess trainer. Everything runs in
          your browser. After the first visit the app keeps working offline:
          puzzles, lessons, the explorer and the analysis engine download in the
          background, and the Maia bots are stored the first time you play one.
        </Line>
        <Line>
          No trackers, no analytics and no ads. The app only talks to other
          sites when you ask it to: importing games, the opt-in Lichess cloud
          evaluations and chess.com avatars, and GitHub sync if you set it up.
        </Line>
        <Box
          component="details"
          sx={{
            "& summary": {
              display: "flex",
              alignItems: "center",
              minHeight: 44,
              cursor: "pointer",
              fontWeight: 600,
              color: "var(--color-accent)",
              borderRadius: "var(--radius-control)",
              "&:focus-visible": {
                outline: "2px solid var(--color-focus)",
                outlineOffset: 2,
              },
            },
          }}
        >
          <summary>Credits and licences</summary>
          <Line>
            Open Chess started as a fork of{" "}
            <Ext href="https://github.com/GuillaumeSD/Chesskit">Chesskit</Ext>{" "}
            by GuillaumeSD (AGPL-3.0). Every part taken from it has since been
            rewritten from scratch.
          </Line>
          <Line>
            The analysis engine and the Stockfish bot run{" "}
            <Ext href="https://stockfishchess.org">Stockfish</Ext> 18 Lite,
            compiled to WebAssembly. It is a separate program under the GNU
            General Public License v3.0 (GPL-3.0), shipped with its own licence
            and source note.
          </Line>
          <Line>
            The human-like bots use the{" "}
            <Ext href="https://github.com/CSSLab/maia2">Maia-2</Ext> model by
            CSSLab, University of Toronto (MIT), run with ONNX Runtime Web
            (MIT). Puzzles, opening names and the explorer games come from the{" "}
            <Ext href="https://database.lichess.org">Lichess open database</Ext>{" "}
            (CC0).
          </Line>
          <Line>
            Type is set in Epilogue and IBM Plex Mono (SIL Open Font License
            1.1). Icons are Material Design Icons (Apache-2.0).
          </Line>
          <Line>
            Piece sets: Chessnut by Alexis Luengas (Apache-2.0); Fantasy,
            Spatial and Celtic by Maurizio Monge (MIT); RhosGFX by RhosGFX
            (CC0); Kiwen-suwi by neverRare and Firi by James Faure, both under{" "}
            <Ext href="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </Ext>
            .
          </Line>
          <Line>
            Licence: MIT. Stockfish and the other bundled components keep their
            own licences, listed in COPYING.md and THIRD_PARTY_NOTICES.md.
          </Line>
        </Box>
      </Box>
    </SettingsCard>
  );
}
