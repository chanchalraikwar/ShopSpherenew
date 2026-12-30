import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { API_BASE_URL } from '../../../../core/config/api.config';
interface Coupon {sellerId?:string;code:string;type:string;value:number;minimum:number;maximum:number;limit:number;used:number;active:boolean;startsAt:string;endsAt:string;}
@Component({standalone:true,imports:[FormsModule],templateUrl:'./admin-coupons.html',styleUrl:'./admin-coupons.scss'})
export class AdminCoupons {
 private http=inject(HttpClient); sellerMode=inject(ActivatedRoute).snapshot.data['sellerMode']===true; private url=API_BASE_URL+(this.sellerMode?'/seller/coupons':'/admin/coupons');
 sellers=signal<{id:string;businessName:string}[]>([]); sellerId='';
 coupons=signal<Coupon[]>([]);message=signal('');busy=signal(false);
 code='';type='Percentage';value=10;minimum=499;maximum=200;limit=100;start=new Date().toISOString().slice(0,16);end=new Date(Date.now()+30*86400000).toISOString().slice(0,16);
 enabledCount(){return this.coupons().filter(c=>c.active).length;}
 redemptionCount(){return this.coupons().reduce((sum,c)=>sum+c.used,0);}
 constructor(){this.load();if(!this.sellerMode)this.http.get<{id:string;businessName:string}[]>(this.url+'/sellers').subscribe({next:s=>this.sellers.set(s),error:e=>this.fail(e)}); }
 fail(e:any){this.busy.set(false);this.message.set(e.error?.message || `Request failed (${e.status})`);}
 load(){this.http.get<Coupon[]>(this.url).subscribe({next:c=>this.coupons.set(c),error:e=>this.fail(e)});}
 save(){if(!this.start||!this.end)return;this.busy.set(true);this.http.post(this.url,{sellerId:this.sellerId||null,code:this.code,type:this.type,value:this.value,minimum:this.minimum,maximum:this.maximum,limit:this.limit,active:true,startsAt:this.start+':00Z',endsAt:this.end+':00Z'}).subscribe({next:()=>{this.busy.set(false);this.message.set('Coupon created');this.code='';this.load();},error:e=>this.fail(e)});}
 toggle(c:Coupon){this.busy.set(true);this.http.patch(this.url+'/'+encodeURIComponent(c.code)+'/active',!c.active).subscribe({next:()=>{this.busy.set(false);this.load();},error:e=>this.fail(e)});}
}
