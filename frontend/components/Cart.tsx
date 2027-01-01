'use client';

import calcTotalPrice from '../lib/calcTotalPrice';
import formatMoney from '../lib/formatMoney';
import { useAppState } from '../lib/appState';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from './ui/sheet';
import { Button } from './ui/button';
import CartItem from './CartItem';
import TakeMyMoney from './TakeMyMoney';

export default function Cart() {
  const app = useAppState();
  if (!app.currentUser) return null;
  return (
    <Sheet
      open={app.cartOpen}
      onOpenChange={(open) => {
        if (!open) app.closeCart();
      }}
    >
      <SheetContent
        className="w-full gap-0 sm:max-w-md"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById('cart-trigger')?.focus();
        }}
      >
        <SheetHeader className="border-b p-5">
          <SheetTitle>Cart</SheetTitle>
          <SheetDescription>
            {app.cartCount
              ? `${app.cartCount} item${app.cartCount === 1 ? '' : 's'}`
              : 'Your cart is empty.'}
          </SheetDescription>
        </SheetHeader>
        {app.cartError && (
          <p role="alert" className="p-5 text-danger">
            {app.cartError}
          </p>
        )}
        {app.cart.length > 0 && (
          <>
            <ul className="min-h-0 flex-1 overflow-auto px-5">
              {app.cart.map((cartItem) => (
                <CartItem key={cartItem.id} cartItem={cartItem} />
              ))}
            </ul>
            <SheetFooter className="gap-4 border-t p-5">
              <p className="flex justify-between font-medium">
                Total <span>{formatMoney(calcTotalPrice(app.cart))}</span>
              </p>
              <TakeMyMoney>
                <Button disabled={app.cartBusy}>
                  {app.checkingOut ? 'Starting checkout…' : 'Check out'}
                </Button>
              </TakeMyMoney>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
