import { Component, inject, input, signal, effect, output } from '@angular/core';
import { Subscription } from 'rxjs';
import { CurrencyPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../config/api.config';
import { CartService } from '../../features/cart/services/cart.service';
interface Quote { testMode?: boolean; estimated: boolean; gross: number; taxableValue: number; tax: number; testTax?: number; shipping: number; discount: number; total: number; cgst: number|null; sgst: number|null; utgst: number|null; igst: number|null; lines: { productId: string; hsnCode: string; rate: number; taxableValue: number; tax: number; testTax?: number; sellerTaxStatus: string; sellerName: string; gstin: string }[] }
@Component({selector:'app-india-billing-summary', standalone:true, imports:[CurrencyPipe], template: `
@if (loading()) { <p>Calculating GST…</p> }
@if (error()) { <p role="alert">{{error()}}</p> }
@if (quote(); as q) {
  @if(q.testMode) { <p>Test calculation only — same tax for every state. Not statutory GST.</p> }
  @if(q.estimated && !q.testMode) { <p>Estimated GST. Enter delivery state at checkout to confirm the tax split.</p> }
  @for (line of q.lines; track line.productId) {
    <div class="line"><strong>{{line.sellerName}}</strong><br>HSN {{line.hsnCode || "—"}} · {{q.testMode ? "Test tax" : "GST"}} {{line.rate}}% · {{line.sellerTaxStatus}}<br>
    @if(line.gstin) { GSTIN: {{line.gstin}}<br> }
    Taxable {{line.taxableValue | currency:'INR':'₹'}} · {{q.testMode ? "Test tax" : "GST"}} {{(q.testMode ? (line.testTax ?? line.tax) : line.tax) | currency:'INR':'₹'}}</div>
  }
  <div class="row"><span>{{q.testMode ? "Items (test tax inclusive)" : "Items (GST inclusive)"}}</span><strong>{{q.gross | currency:'INR':'₹'}}</strong></div>
  <div class="row"><span>Marketplace coupon credit</span><strong>{{q.discount | currency:'INR':'₹'}}</strong></div>
  <div class="row"><span>Taxable value</span><strong>{{q.taxableValue | currency:'INR':'₹'}}</strong></div>
  @if(!q.estimated) {
    @if(q.cgst) { <div class="row"><span>CGST</span><strong>{{q.cgst | currency:'INR':'₹'}}</strong></div> }
    @if(q.sgst) { <div class="row"><span>SGST</span><strong>{{q.sgst | currency:'INR':'₹'}}</strong></div> }
    @if(q.utgst) { <div class="row"><span>UTGST</span><strong>{{q.utgst | currency:'INR':'₹'}}</strong></div> }
    @if(q.igst) { <div class="row"><span>IGST</span><strong>{{q.igst | currency:'INR':'₹'}}</strong></div> }
    <div class="row"><span>Delivery state</span><strong>{{province()}}</strong></div>
  }
  <div class="row"><span>{{q.testMode ? "Illustrative tax included" : "Total GST included"}}</span><strong>{{(q.testMode ? (q.testTax ?? q.tax) : q.tax) | currency:'INR':'₹'}}</strong></div>
  <div class="row"><span>Shipping</span><strong>{{q.shipping | currency:'INR':'₹'}}</strong></div>
  <div class="row total"><span>{{q.estimated ? 'Estimated total' : 'Grand total'}}</span><strong>{{q.total | currency:'INR':'₹'}}</strong></div>
}
`,styles:[`:host{display:block}.row{display:flex;justify-content:space-between;gap:12px;padding:8px 0}.total{border-top:1px solid #ddd;font-size:1.15rem;color:#c54a25}.line{padding:8px 0;border-bottom:1px solid #eee;font-size:.85rem;overflow-wrap:anywhere}p{font-size:.85rem}`]})
export class IndiaBillingSummary {
  readonly province = input('');
  readonly couponCode = input('');
  readonly ready = output<boolean>();
  readonly failure = output<string>();
  readonly quote = signal<Quote|null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private readonly http = inject(HttpClient);
  private readonly cart = inject(CartService);
  constructor(){
    effect(cleanup=>{
      const province=this.province().trim();
      const couponCode=this.couponCode();
      const items=this.cart.items().map(x=>({productId:x.product.id,quantity:x.quantity}));
      this.quote.set(null); this.error.set(''); this.ready.emit(false); this.failure.emit(''); this.loading.set(items.length>0);
      if(!items.length) return;
      let sub: Subscription|undefined;
      const timer=setTimeout(()=>{
        sub=this.http.post<Quote>(`${API_BASE_URL}/india-tax/quote`,{province,items,couponCode}).subscribe({next:q=>{this.quote.set(q);this.loading.set(false);this.ready.emit(!q.estimated);},error:e=>{this.loading.set(false);const message = typeof e.error?.message === 'string' ? e.error.message : e.status === 0 ? 'Cannot reach GST API. Check backend and network.' : e.status === 404 ? 'GST quotation API is unavailable.' : 'Unable to calculate GST. Please try again.'; this.error.set(message); this.failure.emit(message);}});
      },300);
      cleanup(()=>{clearTimeout(timer);sub?.unsubscribe();});
    });
  }
}
