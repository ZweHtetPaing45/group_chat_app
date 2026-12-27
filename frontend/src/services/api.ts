import axios from 'axios';
import type { Session } from '../types';
export const api = axios.create({baseURL:'/api',withCredentials:true,timeout:15000});
const authApi = axios.create({baseURL:'/api',withCredentials:true,timeout:15000});
let token:string|null=null;
let refreshPromise:Promise<Session>|null=null;
let onSession:((session:Session|null)=>void)|undefined;
export function setSessionHandler(handler:(session:Session|null)=>void) { onSession=handler; }
export function setToken(value:string|null) { token=value; }
export function refreshSession():Promise<Session> {
  if (!refreshPromise) {
    const run=async()=> {
      const {data}=await authApi.post<Session>('/auth/refresh');
      token=data.accessToken; onSession?.(data); return data;
    };
    // Refresh cookies rotate. Serialize refreshes across tabs where Web Locks is available.
    const serialized=async():Promise<Session>=>{
      if (navigator.locks) return await navigator.locks.request('commons-refresh',run);
      return await run();
    };
    refreshPromise=serialized()
      .catch(error=>{
        if (axios.isAxiosError(error) && [401,403].includes(error.response?.status ?? 0)) {
          token=null;onSession?.(null);
        }
        throw error;
      })
      .finally(()=>{refreshPromise=null;});
  }
  return refreshPromise!;
}
export async function login(login:string,password:string) {
  const {data}=await authApi.post<Session>('/auth/login',{login,password});
  token=data.accessToken; onSession?.(data); return data;
}
export async function logout() {
  await authApi.post('/auth/logout');
  token=null; onSession?.(null);
}
api.interceptors.request.use(config=>{
  if (token) config.headers.Authorization='Bearer '+token;
  return config;
});
api.interceptors.response.use(r=>r,async error=>{
  const request=error.config;
  if (error.response?.status===401 && request && !request._retried) {
    request._retried=true;
    const session=await refreshSession();
    request.headers.Authorization='Bearer '+session.accessToken;
    return api(request);
  }
  return Promise.reject(error);
});
export function errorMessage(error:unknown, fallback='Something went wrong. Please try again.') {
  if (axios.isAxiosError(error)) return error.response?.data?.error?.message ?? (error.code==='ECONNABORTED' ? 'The request timed out.' : fallback);
  return fallback;
}

