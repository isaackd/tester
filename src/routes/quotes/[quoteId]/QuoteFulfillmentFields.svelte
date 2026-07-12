<script lang="ts">
	import type { DeliveryAddressState } from "./page.shared";

	let { fulfillmentMethod, deliveryAddress }: Props = $props();

	type Props = {
		fulfillmentMethod: "pickup" | "delivery";
		deliveryAddress: DeliveryAddressState;
	};
</script>

<input type="hidden" name="fulfillment_method" value={fulfillmentMethod} />
<input type="hidden" name="delivery_name" value={deliveryAddress.name} />
<input type="hidden" name="delivery_address_line_1" value={deliveryAddress.address_line_1} />
<input type="hidden" name="delivery_address_line_2" value={deliveryAddress.address_line_2} />
<input type="hidden" name="delivery_city_locality" value={deliveryAddress.city_locality} />
<input type="hidden" name="delivery_state_province" value={deliveryAddress.state_province} />
<input type="hidden" name="delivery_postal_code" value={deliveryAddress.postal_code} />
<input type="hidden" name="delivery_country_code" value="CA" />
<input type="hidden" name="delivery_phone" value={deliveryAddress.phone} />
