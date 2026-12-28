import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Stripe from 'https://esm.sh/stripe@14.21.0';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY'), webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
    // Without the signing secret nothing can be trusted, so nothing is accepted. Stripe keeps trying until it is set.
    if (!stripeKey || !webhookSecret) {
      console.error('STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is not set');
      return new Response(JSON.stringify({ error: 'Payments are not set up' }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
    });

    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      throw new Error('No signature provided');
    }

    const body = await req.text();
    
    // Proves the message came from Stripe and is recent. A forged or altered one stops here.
    const event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider());

    console.log('Webhook event received:', event.type);

    // Initialize Supabase client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Handle different event types
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        console.log('Checkout session completed:', session.id);

        // One-off payments (premium reports) are recorded by the premium-reports function.
        if (session.mode !== 'subscription' || !session.subscription) break;
        if (session.payment_status === 'unpaid') break;

        // Get subscription details
        const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
        
        // The account that started the payment is recorded on it. Older payments carry only an email address.
        let userId = session.metadata?.user_id as string | undefined;
        if (!userId) {
          const customer = await stripe.customers.retrieve(session.customer as string);
          const customerEmail = (customer as any).email?.toLowerCase();
          for (let page = 1; customerEmail && !userId && page <= 50; page++) {
            const { data: users, error: userError } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
            if (userError) throw userError;
            userId = users.users.find((u) => u.email?.toLowerCase() === customerEmail)?.id;
            if (users.users.length < 1000) break;
          }
        }
        if (!userId) throw new Error(`No account found for payment ${session.id}`);

        // Extract plan details from metadata
        const planName = session.metadata?.plan_name || 'Unknown';
        const platform = session.metadata?.platform || 'finance';

        // Insert or update subscription
        const { error: subError } = await supabaseAdmin
          .from('subscriptions')
          .upsert({
            user_id: userId,
            stripe_customer_id: session.customer,
            stripe_subscription_id: session.subscription,
            stripe_price_id: subscription.items.data[0].price.id,
            plan_name: planName,
            platform: platform,
            status: subscription.status,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'stripe_subscription_id'
          });

        if (subError) {
          console.error('Error upserting subscription:', subError);
          throw subError; // Stripe sends it again
        } else {
          console.log('Subscription created/updated successfully');
        }
        break;
      }

      case 'customer.subscription.updated': {
        // Read it fresh: messages can arrive out of order.
        const subscription = await stripe.subscriptions.retrieve((event.data.object as any).id);
        console.log('Subscription updated:', subscription.id);

        // Update subscription in database
        const { error: updateError } = await supabaseAdmin
          .from('subscriptions')
          .update({
            status: subscription.status,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancel_at_period_end: subscription.cancel_at_period_end,
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id);

        if (updateError) {
          console.error('Error updating subscription:', updateError);
          throw updateError; // Stripe sends it again
        } else {
          console.log('Subscription updated successfully');
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as any;
        console.log('Subscription deleted:', subscription.id);

        // Update subscription status to canceled
        const { error: deleteError } = await supabaseAdmin
          .from('subscriptions')
          .update({
            status: 'canceled',
            updated_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', subscription.id);

        if (deleteError) {
          console.error('Error updating canceled subscription:', deleteError);
          throw deleteError; // Stripe sends it again
        } else {
          console.log('Subscription canceled successfully');
        }
        break;
      }

      default:
        console.log('Unhandled event type:', event.type);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ error: 'The message was not accepted' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    );
  }
});