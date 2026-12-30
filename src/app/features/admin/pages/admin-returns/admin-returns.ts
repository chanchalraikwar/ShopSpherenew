import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { API_BASE_URL } from '../../../../core/config/api.config';
import { OrderResponse } from '../../../../core/models/order.model';
interface ReturnPage { items: OrderResponse[]; totalItems: number; page: number; pageSize: number; summary: Record<string, number>; }
@Component({selector:'app-admin-returns', standalone:true, imports:[CommonModule, FormsModule], templateUrl:'./admin-returns.html', styleUrl:'./admin-returns.scss'})
export class AdminReturns implements OnInit {
  private http = inject(HttpClient);
  private url = `${API_BASE_URL}/admin/returns`;
  readonly stages = ['Return Requested','Return Approved','Returned','Refunded','Return Rejected'];
  data = signal<ReturnPage | null>(null);
  selected = signal<OrderResponse | null>(null);
  busy = signal(false); error = signal(''); message = signal('');
  status = ''; query = ''; page = 1; note = ''; reference = ''; confirmed = false;
  ngOnInit() { this.load(); }
  load(page = 1) {
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.page = page;
    const params = new HttpParams().set('status',this.status).set('q',this.query).set('page',page);
    this.http.get<ReturnPage>(this.url,{params}).subscribe({next:r=>{this.data.set(r); const current = this.selected(); if (current) this.selected.set(r.items.find(item => item.id === current.id) ?? null); this.busy.set(false);},error:e=>{this.error.set(e.error?.message || 'Unable to load returns.'); this.busy.set(false);}});
  }
  select(row: OrderResponse) { this.selected.set(row); this.note=''; this.reference=''; this.confirmed=false; this.message.set(''); }
  act(action: string) {
    const row = this.selected(); if (!row || this.busy()) return;
    if (action==='reject' && !this.note.trim()) return;
    if (action==='refund' && (!this.confirmed || !this.reference.trim())) return;
    this.busy.set(true); this.error.set(''); this.message.set('');
    this.http.post<OrderResponse>(`${this.url}/${encodeURIComponent(row.id)}/${action}`,{note:this.note, reference:this.reference, amount:action==='refund'?row.total:null}).subscribe({next:r=>{this.select(r); this.message.set('Return updated successfully.'); this.busy.set(false); this.load(this.page);},error:e=>{this.error.set(e.error?.message || e.error?.title || `Return update failed (HTTP ${e.status || 0}: ${e.statusText || 'Network error'}). ${e.status === 404 ? 'Check that the updated backend is running.' : 'Refresh and check the backend logs.'}`); this.busy.set(false);}});
  }
}
