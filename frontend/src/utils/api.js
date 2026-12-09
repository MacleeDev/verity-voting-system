import axios from "axios";

export const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
export const SCHOOL_NAME = process.env.REACT_APP_SCHOOL_NAME || "Dedan Kimathi University of Technology";

export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

export function apiError(err) {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === "ERR_NETWORK" || err?.message === "Network Error") {
    return "Can't reach the election server. Check that the backend is running.";
  }
  return err?.message || "Something went wrong.";
}
