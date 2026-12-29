import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import { Observable } from 'rxjs';

import {
  API_BASE_URL
} from '../../../core/config/api.config';

export type UserRole = 'Customer' | 'Seller' | 'Admin';

export interface AdminUser {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAtUtc: string;
}

export interface AdminUsersResponse {
  items: AdminUser[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface UpdateRoleResponse {
  message: string;
  user: AdminUser;
}

@Injectable({
  providedIn: 'root'
})
export class AdminUsersService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_BASE_URL}/admin/users`;

  getUsers(
    search: string = '',
    role: string = '',
    page: number = 1,
    pageSize: number = 10, status: string = "All"
  ): Observable<AdminUsersResponse> {

    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (search.trim()) {
      params = params.set('search', search.trim());
    }

    if (role && role !== 'All') {
      params = params.set('role', role);
    }

    if (status !== "All") params = params.set("status", status);
    return this.http.get<AdminUsersResponse>(
      this.apiUrl,
      { params }
    );
  }

  stats() { return this.http.get<{total:number;customers:number;sellers:number;suspended:number}>(`${this.apiUrl}/stats`); }
  details(id:string) { return this.http.get<{user:AdminUser;orders:{id:string;orderNumber:string;status:string;total:number;currencyCode:string;createdAtUtc:string}[];activity:{actorId:string;action:string;atUtc:string}[]}>(`${this.apiUrl}/${id}`); }
  create(data:{displayName:string;email:string;password:string}) { return this.http.post<AdminUser>(this.apiUrl,data); }
  edit(id:string,displayName:string) { return this.http.put<AdminUser>(`${this.apiUrl}/${id}`,{displayName}); }
  status(id:string,isActive:boolean) { return this.http.patch<AdminUser>(`${this.apiUrl}/${id}/status`,{isActive}); }
  updateRole(
    userId: string,
    role: UserRole
  ): Observable<UpdateRoleResponse> {

    return this.http.put<UpdateRoleResponse>(
      `${this.apiUrl}/${userId}/role`,
      { role }
    );
  }
}
