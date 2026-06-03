import { Component, inject, signal } from '@angular/core';
import { NgIf } from '@angular/common';
import { AuthService } from '../core/services/auth.service';
import { HlmButtonDirective } from '../shared/ui/button/hlm-button.directive';
import { HlmCardComponent } from '../shared/ui/card/hlm-card.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [NgIf, HlmButtonDirective, HlmCardComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  protected readonly authService = inject(AuthService);
  protected readonly error = signal<string | null>(null);

  async signIn(): Promise<void> {
    this.error.set(null);
    try {
      await this.authService.signIn();
    } catch (err) {
      this.error.set('Sign-in failed. Please try again.');
      console.error('Sign-in error:', err);
    }
  }
}
