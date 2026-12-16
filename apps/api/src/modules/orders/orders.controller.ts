import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { OrderStatus } from '@kheddar/shared';
import { CurrentUser, Roles } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth.types';
import { OrdersService } from './orders.service';
import { AssignDto, CreateOrderDto, DeliveredDto, MerchantStatusDto, NoteDto } from './orders.dto';

@Controller()
export class OrdersController {
  constructor(private readonly svc: OrdersService) {}

  // Client
  @Post('orders') create(@CurrentUser() u: AuthUser, @Body() b: CreateOrderDto) { return this.svc.create(u, b); }
  @Get('orders/mine') mine(@CurrentUser() u: AuthUser) { return this.svc.mine(u); }
  @Get('orders/:id') get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.get(u, id); }
  @Post('orders/:id/cancel') cancel(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.cancelByCustomer(u, id); }

  // Commerçant
  @Roles('MERCHANT') @Get('merchant/orders') merchantOrders(@CurrentUser() u: AuthUser, @Query('status') status?: OrderStatus) { return this.svc.merchantOrders(u, status); }
  @Roles('MERCHANT') @Get('merchant/summary') summary(@CurrentUser() u: AuthUser) { return this.svc.merchantSummary(u); }
  @Roles('MERCHANT') @Post('merchant/orders/:id/status') merchantMove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: MerchantStatusDto) { return this.svc.merchantMove(u, id, b.to, b.note); }

  // Local de Témara
  @Roles('HUB', 'ADMIN') @Get('hub/orders') hubOrders() { return this.svc.hubOrders(); }
  @Roles('HUB', 'ADMIN') @Get('hub/couriers') hubCouriers() { return this.svc.hubCouriers(); }
  @Roles('HUB', 'ADMIN') @Post('hub/orders/:id/receive') receive(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.hubReceive(u, id); }
  @Roles('HUB', 'ADMIN') @Post('hub/orders/:id/assign') assign(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: AssignDto) { return this.svc.hubAssign(u, id, b.courierId); }
  @Roles('HUB', 'ADMIN') @Post('hub/orders/:id/reconcile') reconcile(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.svc.hubReconcile(u, id); }

  // Livreur KHEddAR
  @Roles('COURIER') @Get('courier/deliveries') deliveries(@CurrentUser() u: AuthUser) { return this.svc.courierDeliveries(u); }
  @Roles('COURIER') @Post('courier/deliveries/:id/delivered') delivered(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: DeliveredDto) { return this.svc.courierDelivered(u, id, b.collectedCents); }
  @Roles('COURIER') @Post('courier/deliveries/:id/failed') failed(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() b: NoteDto) { return this.svc.courierFailed(u, id, b.note); }
}
