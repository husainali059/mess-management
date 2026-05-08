import AsyncStorage from "@react-native-async-storage/async-storage";

export const setToken = (token) => AsyncStorage.setItem("student_token", token);
export const getToken = () => AsyncStorage.getItem("student_token");
export const clearToken = () => AsyncStorage.removeItem("student_token");