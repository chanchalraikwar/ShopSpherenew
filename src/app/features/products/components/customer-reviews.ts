import { Component, Input, OnChanges, inject, signal, DestroyRef, Output, EventEmitter } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { API_BASE_URL } from '../../../core/config/api.config';
import { AuthService } from '../../auth/services/auth.service';
interface Review { id:string; rating:number; title:string; comment:string; status?:string; }
@Component({selector:'app-customer-reviews',standalone:true,imports:[FormsModule],template:`
<section class="reviews"><h2>Customer reviews</h2>
<p class="stars">{{stars(Math.round(average()))}} {{average().toFixed(1)}} / 5 · {{total()}} reviews</p>
@if (loadError()) { <p role="alert">{{loadError()}}</p><button type="button" (click)="load()">Retry loading reviews</button> }
@if (message()) { <p role="status">{{message()}}</p> }
@for (r of rows(); track r.id) { <article><strong class="stars">{{stars(r.rating)}}</strong> <strong>{{r.title}}</strong><p>{{r.comment}}</p><small>Verified purchase</small></article> }
@if (loaded() && !rows().length) { <p>No published reviews yet.</p> }
<button [disabled]="page===1 || busy()" (click)="page=page-1;load()">Previous</button>
<button [disabled]="page*20>=total() || busy()" (click)="page=page+1;load()">Next</button>
@if (auth.isRegisteredUser()) {
<h3>Write or edit your review</h3><p>Available after a paid, delivered purchase. Reviews are published after purchase verification.</p>
@if (status()) { <p>Your review: {{status()}}</p> }
<form (ngSubmit)="save()"><label>Rating <select name="rating" [(ngModel)]="rating">@for(n of [1,2,3,4,5];track n){<option [ngValue]="n">{{n}} stars</option>}</select></label>
<label>Title<input name="title" [(ngModel)]="title" required maxlength="120"></label>
<label>Review<textarea name="comment" [(ngModel)]="comment" required maxlength="2000"></textarea></label>
<button type="submit" [disabled]="busy() || !title.trim() || !comment.trim()">Submit review</button>
@if(status()){<button type="button" [disabled]="busy()" (click)="remove()">Delete my review</button>}
</form>
} @else { <p>Sign in to review a purchased product.</p> }
@if(auth.isAdmin()){<h3>Pending reviews</h3>@for(r of pending();track r.id){<article>{{stars(r.rating)}} — {{r.title}}<p>{{r.comment}}</p><button [disabled]="busy()" (click)="moderate(r.id,true)">Approve</button><button [disabled]="busy()" (click)="moderate(r.id,false)">Reject</button></article>}}
</section>`,styles:[`.reviews{padding:24px;background:white;border:1px solid #e2e8f0;border-radius:12px;margin:24px 0;color:#202124}article{padding:12px 0;border-bottom:1px solid #eee}.stars{color:#e5a000}label{display:block;margin:12px 0}input,textarea,select{display:block;padding:8px;border:1px solid #ccc;border-radius:5px;max-width:100%}input,textarea{width:100%;box-sizing:border-box}button{padding:8px 12px;margin:4px;border:1px solid #ccc;border-radius:5px;cursor:pointer}button:disabled{opacity:.5}`]})
export class CustomerReviews implements OnChanges {
 @Input({required:true}) productId!:string;
 @Output() ratingChanged = new EventEmitter<{productId:string; averageRating:number; reviewCount:number}>();
 average=signal(0);
 loaded=signal(false); loadError=signal(''); private generation=0;
 readonly auth=inject(AuthService); private http=inject(HttpClient); private destroy=inject(DestroyRef);
 rows=signal<Review[]>([]); pending=signal<Review[]>([]); total=signal(0); status=signal(''); message=signal(''); busy=signal(false);
 page=1; rating=5; title=''; comment='';
 get url(){return `${API_BASE_URL}/products/${encodeURIComponent(this.productId)}/reviews`;}
 stars(n:number){return '★'.repeat(n)+'☆'.repeat(5-n);}
 ngOnChanges(){this.page=1;this.loaded.set(false);this.loadError.set('');this.average.set(0);this.total.set(0);this.rows.set([]);this.pending.set([]);this.status.set('');this.title='';this.comment='';this.rating=5;this.load();}
 load(){const id=this.productId;const generation=++this.generation;this.loadError.set('');this.loaded.set(false);this.http.get<{items:Review[];total:number;averageRating:number}>(this.url,{params:{page:this.page,_:Date.now()}}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{if(id===this.productId && generation===this.generation){this.rows.set(r.items ?? []);this.loaded.set(true);this.total.set(r.total);this.average.set(r.averageRating ?? 0);this.ratingChanged.emit({productId:id,averageRating:r.averageRating ?? 0,reviewCount:r.total});}},error:e=>{if(generation===this.generation){this.loadError.set('Unable to load published reviews (HTTP '+e.status+').');}}});
 if(this.auth.isRegisteredUser())this.http.get<{review:Review|null}>(this.url+'/mine').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{if(id===this.productId && generation===this.generation){this.status.set(r.review?.status??'');this.rating=r.review?.rating??5;this.title=r.review?.title??'';this.comment=r.review?.comment??'';}},error:e=>{if(generation===this.generation)this.loadError.set('Unable to load your review (HTTP '+e.status+').');}});
 if(this.auth.isAdmin())this.http.get<Review[]>(this.url+'/moderation').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{if(id===this.productId && generation===this.generation)this.pending.set(r);},error:e=>{if(generation===this.generation)this.loadError.set('Unable to load pending reviews (HTTP '+e.status+').');}});}
 save(){this.mutate(this.http.put(this.url+'/mine',{rating:this.rating,title:this.title,comment:this.comment}),'Review published successfully.');}
 remove(){if(confirm('Delete your review?'))this.mutate(this.http.delete(this.url+'/mine'),'Review deleted.');}
 moderate(id:string,approve:boolean){this.mutate(this.http.put(this.url+'/moderation/'+encodeURIComponent(id),{approve}),'Review moderation saved.');}
 private mutate(request:import('rxjs').Observable<unknown>,message:string){if(this.busy())return;this.busy.set(true);request.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.busy.set(false);this.message.set(message);this.page=1;this.load();},error:e=>{this.busy.set(false);this.message.set(e.error?.message??'Review action failed (HTTP '+e.status+'). Please try again.');}});}
}
