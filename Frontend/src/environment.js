let IS_PROD = true;
// Set to true for production, false for development

const server = IS_PROD
  ? "https://callsphere-kfid.onrender.com/"
  : "http://localhost:8000";

// {
//     development: "http://localhost:8000",
//     production: "https://callsphere-kfid.onrender.com/",
//   }
// : {
//     development: "http://localhost:8000",
//     production: "https://callsphere-kfid.onrender.com/",
//   };

export default server;
