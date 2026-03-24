import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

// Vloggers
export const getVloggers = () => api.get('/vloggers').then(r => r.data);
export const addVlogger = (uid_or_url) => api.post('/vloggers', { uid_or_url }).then(r => r.data);
export const deleteVlogger = (id) => api.delete(`/vloggers/${id}`).then(r => r.data);
export const syncVlogger = (id) => api.post(`/vloggers/${id}/sync`).then(r => r.data);
export const getVloggerStatus = (id) => api.get(`/vloggers/${id}/status`).then(r => r.data);
export const getVloggerVideos = (id) => api.get(`/vloggers/${id}/videos`).then(r => r.data);

// Spots
export const getSpots = (vlogger_id) =>
  api.get('/spots', { params: vlogger_id ? { vlogger_id } : {} }).then(r => r.data);
export const updateSpot = (id, data) => api.patch(`/spots/${id}`, data).then(r => r.data);
export const deleteSpot = (id) => api.delete(`/spots/${id}`).then(r => r.data);
