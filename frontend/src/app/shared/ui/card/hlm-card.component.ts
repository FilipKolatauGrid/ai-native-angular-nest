import { Component, Input } from '@angular/core';
import { NgClass } from '@angular/common';

@Component({
  selector: 'hlm-card',
  standalone: true,
  imports: [NgClass],
  template: `
    <div [ngClass]="['rounded-lg border bg-card text-card-foreground shadow-sm', class]">
      <ng-content />
    </div>
  `,
})
export class HlmCardComponent {
  @Input() class: string = '';
}
