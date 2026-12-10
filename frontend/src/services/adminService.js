import { api } from "../utils/api";
import { getToken } from "../utils/auth";

export const getDashboardStats = () =>
  api("/api/admin/stats", "GET", null, getToken());

export const getUsersAdmin = () =>
  api("/api/admin/users", "GET", null, getToken());

export const createProviderAccount = (data) =>
  api("/api/admin/providers", "POST", data, getToken());

export const deleteUserAdmin = (id) =>
  api(`/api/admin/users/${id}`, "DELETE", null, getToken());

export const updateUserAdmin = (id, data) =>
  api(`/api/admin/users/${id}`, "PUT", data, getToken());

export const getDoctorsAdmin = () =>
  api("/api/admin/doctors", "GET", null, getToken());

export const deleteDoctor = (id) =>
  api(`/api/admin/doctors/${id}`, "DELETE", null, getToken());

export const getOrdersAdmin = () =>
  api("/api/admin/orders", "GET", null, getToken());

export const updateOrder = (id, data) =>
  api(`/api/admin/orders/${id}`, "PUT", data, getToken());

export const getAppointmentsAdmin = () =>
  api("/api/admin/appointments", "GET", null, getToken());

export const updateAppointment = (id, data) =>
  api(`/api/admin/appointments/${id}`, "PUT", data, getToken());

export const getMedicinesAdmin = () =>
  api("/api/admin/medicines", "GET", null, getToken());

export const addMedicine = (data) =>
  api("/api/admin/medicines", "POST", data, getToken());

export const updateMedicine = (id, data) =>
  api(`/api/admin/medicines/${id}`, "PUT", data, getToken());

export const deleteMedicine = (id) =>
  api(`/api/admin/medicines/${id}`, "DELETE", null, getToken());

export const getHospitalsAdmin = () =>
  api("/api/admin/hospitals", "GET", null, getToken());

export const getAmbulancesAdmin = () =>
  api("/api/admin/ambulances", "GET", null, getToken());

export const addAmbulance = (data) =>
  api("/api/admin/ambulances", "POST", data, getToken());

export const updateAmbulance = (id, data) =>
  api(`/api/admin/ambulances/${id}`, "PUT", data, getToken());

export const deleteAmbulance = (id) =>
  api(`/api/admin/ambulances/${id}`, "DELETE", null, getToken());
