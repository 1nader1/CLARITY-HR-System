// Production build (used by `ng build` and the Docker image).
// The API is served from the same origin through the nginx reverse proxy, so no host or port is needed.
export const environment = {
  production: true,
  apiUrl: '/api'
};
