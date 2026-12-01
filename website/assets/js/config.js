window.EDITIO_CONFIG = Object.freeze({
  apiBaseUrl: ["editioapp.com", "www.editioapp.com"].includes(window.location.hostname)
    ? "https://api.editioapp.com"
    : "",
  supportEmail: "editioapp@gmail.com"
});
