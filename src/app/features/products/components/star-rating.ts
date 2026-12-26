import { Component, Input } from '@angular/core';
@Component({selector:'app-star-rating', standalone:true, template:`
  @if (count > 0) {
    <span class="stars" [attr.aria-label]="rating.toFixed(1) + ' out of 5 stars'">@for (n of [1,2,3,4,5]; track n) {<span class="star">☆<span class="fill" [style.width.%]="fill(n)">★</span></span>}</span>
    <span class="count">{{rating.toFixed(1)}} ({{count}})</span>
  } @else { <span class="count">No reviews yet</span> }
`,styles:[`.stars{color:#e5a000;white-space:nowrap}.star{position:relative;display:inline-block}.fill{position:absolute;left:0;top:0;overflow:hidden}.count{font-size:12px;color:#64748b;margin-left:4px}:host{display:block;margin:5px 0}`]})
export class StarRating { @Input() rating=0; @Input() count=0; fill(n:number){return Math.max(0,Math.min(1,this.rating-n+1))*100;} }
