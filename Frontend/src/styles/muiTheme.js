import { createTheme } from "@mui/material/styles";

const muiTheme = createTheme({
  palette: {
    mode: "dark",

    primary: {
      main: "#ff9839",
      dark: "#ff7b18",
      light: "#ffb66f",
      contrastText: "#080808",
    },

    background: {
      default: "#080808",
      paper: "#141416",
    },

    text: {
      primary: "#ffffff",
      secondary: "#a1a1aa",
    },

    divider: "#343438",

    success: {
      main: "#22c55e",
    },

    warning: {
      main: "#eab308",
    },

    error: {
      main: "#ef4444",
    },
  },

  typography: {
    fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',

    button: {
      textTransform: "none",
      fontWeight: 600,
    },
  },

  shape: {
    borderRadius: 12,
  },

  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          transition: "all 250ms ease",

          "&:active": {
            transform: "scale(0.97)",
          },
        },
      },
    },

    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },

    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: "#141416",
          border: "1px solid #343438",
          borderRadius: 14,
        },
      },
    },

    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 8,

          "&:hover": {
            backgroundColor: "rgba(255, 152, 57, 0.12)",
          },
        },
      },
    },

    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: "#141416",
          border: "1px solid #343438",
          borderRadius: 20,
        },
      },
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: "#1b1b1e",

          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: "#343438",
          },

          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: "#ff9839",
          },

          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: "#ff9839",
          },
        },
      },
    },

    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: "#1f1f23",
          color: "#ffffff",
          border: "1px solid #343438",
        },
      },
    },
  },
});

export default muiTheme;
